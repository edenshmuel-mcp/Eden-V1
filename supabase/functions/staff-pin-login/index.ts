import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "@supabase/supabase-js";

const corsHeaders = {
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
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

const sha256Hex = async (value: string) => {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(value),
  );
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
};

const isUuid = (value: string) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value,
  );

Deno.serve(async (request) => {
  const requestOrigin = request.headers.get("origin");
  const configuredOrigins = (Deno.env.get("APP_ALLOWED_ORIGINS") ?? "")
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

  const rawPayload = await request.text();
  if (new TextEncoder().encode(rawPayload).byteLength > 1_024) {
    return jsonResponse({ error: "payload_too_large" }, 413, allowedOrigin);
  }

  let payload: Record<string, unknown>;
  try {
    payload = JSON.parse(rawPayload) as Record<string, unknown>;
  } catch {
    return jsonResponse({ error: "invalid_json" }, 400, allowedOrigin);
  }

  const providedPin =
    typeof payload.pin === "string" ? payload.pin.trim() : "";
  if (!/^\d{6}$/.test(providedPin)) {
    return jsonResponse({ error: "invalid_pin" }, 401, allowedOrigin);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  const businessId = Deno.env.get("PIN_LOGIN_BUSINESS_ID")?.trim() ?? "";
  const appUrl = (Deno.env.get("APP_URL") ?? allowedOrigin).replace(/\/$/, "");

  if (!supabaseUrl || !serviceRoleKey || !isUuid(businessId) || !appUrl) {
    console.error("Staff PIN login is missing required server configuration.");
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

  const forwardedFor = request.headers
    .get("x-forwarded-for")
    ?.split(",")[0]
    ?.trim();
  const clientAddress =
    request.headers.get("cf-connecting-ip") ||
    request.headers.get("x-real-ip") ||
    forwardedFor ||
    "unknown";
  const fingerprint = await sha256Hex(`${clientAddress}|staff-pin-login`);
  const { data: rateLimitAllowed, error: rateLimitError } = await admin.rpc(
    "consume_guest_booking_rate_limit",
    { p_fingerprint: fingerprint },
  );

  if (rateLimitError) {
    console.error("Staff PIN rate-limit check failed.");
    return jsonResponse(
      { error: "pin_login_unavailable" },
      503,
      allowedOrigin,
    );
  }
  if (!rateLimitAllowed) {
    return jsonResponse({ error: "too_many_pin_attempts" }, 429, allowedOrigin);
  }

  const { data: userId, error: resolutionError } = await admin.rpc(
    "resolve_staff_pin_login",
    { p_business_id: businessId, p_pin: providedPin },
  );

  if (resolutionError) {
    console.error("Staff PIN resolution failed.");
    return jsonResponse(
      { error: "pin_login_unavailable" },
      503,
      allowedOrigin,
    );
  }
  if (typeof userId !== "string" || !isUuid(userId)) {
    return jsonResponse({ error: "invalid_pin" }, 401, allowedOrigin);
  }

  const { data: userData, error: userError } =
    await admin.auth.admin.getUserById(userId);
  const email = userData.user?.email?.trim().toLowerCase() ?? "";
  if (userError || !email) {
    console.error("Staff PIN Auth lookup failed.");
    return jsonResponse(
      { error: "pin_login_unavailable" },
      503,
      allowedOrigin,
    );
  }

  const { data: linkData, error: linkError } =
    await admin.auth.admin.generateLink({
      type: "magiclink",
      email,
      options: { redirectTo: `${appUrl}/` },
    });

  if (
    linkError ||
    !linkData.properties?.hashed_token ||
    linkData.user.id !== userId
  ) {
    console.error("Staff PIN session link generation failed.");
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
