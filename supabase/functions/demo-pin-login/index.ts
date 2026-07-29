import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.110.9";

const corsHeaders = {
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const jsonResponse = (
  body: Record<string, unknown>,
  status: number,
  origin: string | null,
) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      "Access-Control-Allow-Origin": origin ?? "null",
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });

const sha256Bytes = async (value: string) =>
  new Uint8Array(
    await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)),
  );

const sha256Hex = async (value: string) =>
  Array.from(await sha256Bytes(value))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");

const pinsMatch = async (providedPin: string, configuredPin: string) => {
  const [providedHash, configuredHash] = await Promise.all([
    sha256Bytes(providedPin),
    sha256Bytes(configuredPin),
  ]);

  let difference = providedHash.length ^ configuredHash.length;
  const length = Math.max(providedHash.length, configuredHash.length);
  for (let index = 0; index < length; index += 1) {
    difference |=
      (providedHash[index] ?? 0) ^ (configuredHash[index] ?? 0);
  }
  return difference === 0;
};

const isUuid = (value: string) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value,
  );

Deno.serve(async (request) => {
  const requestOrigin = request.headers.get("origin");
  const configuredOrigins = (Deno.env.get("APP_ALLOWED_ORIGINS") ??
    "http://localhost:3000,http://127.0.0.1:3000")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
  const allowedOrigin =
    requestOrigin && configuredOrigins.includes(requestOrigin)
      ? requestOrigin
      : null;

  if (request.method === "OPTIONS") {
    return new Response(null, {
      status: allowedOrigin ? 204 : 403,
      headers: {
        ...corsHeaders,
        "Access-Control-Allow-Origin": allowedOrigin ?? "null",
      },
    });
  }

  if (request.method !== "POST" || !allowedOrigin) {
    return jsonResponse({ error: "request_not_allowed" }, 403, allowedOrigin);
  }

  if (!request.headers.get("content-type")?.includes("application/json")) {
    return jsonResponse({ error: "invalid_content_type" }, 415, allowedOrigin);
  }

  const contentLength = Number(request.headers.get("content-length") || 0);
  if (contentLength > 1_024) {
    return jsonResponse({ error: "payload_too_large" }, 413, allowedOrigin);
  }

  let payload: Record<string, unknown>;
  try {
    payload = await request.json();
  } catch {
    return jsonResponse({ error: "invalid_json" }, 400, allowedOrigin);
  }

  const providedPin =
    typeof payload.pin === "string" ? payload.pin.trim() : "";
  if (!/^\d{6}$/.test(providedPin)) {
    return jsonResponse({ error: "invalid_pin" }, 401, allowedOrigin);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const demoAdminPin = Deno.env.get("DEMO_ADMIN_PIN")?.trim() ?? "";
  const demoAdminEmail =
    Deno.env.get("DEMO_ADMIN_EMAIL")?.trim().toLowerCase() ?? "";
  const demoAdminUserId = Deno.env.get("DEMO_ADMIN_USER_ID")?.trim() ?? "";
  const appUrl = (Deno.env.get("APP_URL") ?? allowedOrigin).replace(/\/$/, "");

  if (
    !supabaseUrl ||
    !serviceRoleKey ||
    !/^\d{6}$/.test(demoAdminPin) ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(demoAdminEmail) ||
    !isUuid(demoAdminUserId)
  ) {
    console.error("Demo PIN login is missing required server configuration.");
    return jsonResponse(
      { error: "pin_login_unavailable" },
      503,
      allowedOrigin,
    );
  }

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
    },
  });

  if (!(await pinsMatch(providedPin, demoAdminPin))) {
    const forwardedFor = request.headers
      .get("x-forwarded-for")
      ?.split(",")[0]
      ?.trim();
    const clientAddress =
      request.headers.get("cf-connecting-ip") || forwardedFor || "unknown";
    const fingerprint = await sha256Hex(`${clientAddress}|demo-admin-pin`);
    const { data: rateLimitAllowed, error: rateLimitError } = await admin.rpc(
      "consume_guest_booking_rate_limit",
      { p_fingerprint: fingerprint },
    );

    if (rateLimitError) {
      console.error("Demo PIN rate-limit check failed:", rateLimitError.message);
      return jsonResponse(
        { error: "pin_login_unavailable" },
        503,
        allowedOrigin,
      );
    }
    if (!rateLimitAllowed) {
      return jsonResponse(
        { error: "too_many_pin_attempts" },
        429,
        allowedOrigin,
      );
    }
    return jsonResponse({ error: "invalid_pin" }, 401, allowedOrigin);
  }

  const { data: ownerMembership, error: membershipError } = await admin
    .from("business_memberships")
    .select("role")
    .eq("user_id", demoAdminUserId)
    .eq("role", "owner")
    .eq("is_active", true)
    .maybeSingle();

  if (membershipError) {
    console.error("Demo owner membership check failed:", membershipError.message);
    return jsonResponse(
      { error: "pin_login_unavailable" },
      503,
      allowedOrigin,
    );
  }
  if (!ownerMembership) {
    return jsonResponse(
      { error: "pin_login_unavailable" },
      503,
      allowedOrigin,
    );
  }

  const { data: linkData, error: linkError } =
    await admin.auth.admin.generateLink({
      type: "magiclink",
      email: demoAdminEmail,
      options: { redirectTo: `${appUrl}/` },
    });

  if (
    linkError ||
    !linkData.properties?.hashed_token ||
    linkData.user.id !== demoAdminUserId
  ) {
    console.error("Demo admin magic link generation failed:", linkError?.message);
    return jsonResponse(
      { error: "pin_login_unavailable" },
      503,
      allowedOrigin,
    );
  }

  return jsonResponse(
    {
      tokenHash: linkData.properties.hashed_token,
      verificationType: "magiclink",
    },
    200,
    allowedOrigin,
  );
});
