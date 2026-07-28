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

const isUuid = (value: unknown): value is string =>
  typeof value === "string" &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);

const sha256 = async (value: string) => {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(value),
  );
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
};

Deno.serve(async (request) => {
  const requestOrigin = request.headers.get("origin");
  const configuredOrigins = (Deno.env.get("APP_ALLOWED_ORIGINS") ??
    "http://localhost:3000,http://127.0.0.1:3000")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
  const allowedOrigin = requestOrigin && configuredOrigins.includes(requestOrigin)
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
  if (contentLength > 16_384) {
    return jsonResponse({ error: "payload_too_large" }, 413, allowedOrigin);
  }

  let payload: Record<string, unknown>;
  try {
    payload = await request.json();
  } catch {
    return jsonResponse({ error: "invalid_json" }, 400, allowedOrigin);
  }

  const {
    businessId,
    branchId,
    staffId,
    serviceId,
    optionIds = [],
    startsAt,
    fullName,
    phone,
    email,
    notes,
  } = payload;

  if (
    !isUuid(businessId) ||
    !isUuid(branchId) ||
    !isUuid(staffId) ||
    !isUuid(serviceId) ||
    !Array.isArray(optionIds) ||
    !optionIds.every(isUuid) ||
    typeof startsAt !== "string" ||
    Number.isNaN(Date.parse(startsAt)) ||
    typeof fullName !== "string" ||
    fullName.trim().length < 2 ||
    fullName.length > 120 ||
    typeof phone !== "string" ||
    phone.length > 30 ||
    (email !== undefined && email !== null && typeof email !== "string") ||
    (notes !== undefined && notes !== null && typeof notes !== "string")
  ) {
    return jsonResponse({ error: "invalid_booking_payload" }, 400, allowedOrigin);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

  if (!supabaseUrl || !serviceRoleKey) {
    console.error("Missing Supabase Edge Function runtime secrets.");
    return jsonResponse({ error: "server_configuration_error" }, 500, allowedOrigin);
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
    },
  });

  const forwardedFor = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const clientAddress =
    request.headers.get("cf-connecting-ip") ||
    forwardedFor ||
    "unknown";
  const phoneDigits = phone.replace(/[^0-9]/g, "");
  const fingerprint = await sha256(`${clientAddress}|${phoneDigits}`);
  const { data: rateLimitAllowed, error: rateLimitError } = await supabase.rpc(
    "consume_guest_booking_rate_limit",
    { p_fingerprint: fingerprint },
  );
  if (rateLimitError) {
    console.error("Guest rate-limit check failed:", rateLimitError.message);
    return jsonResponse({ error: "booking_failed" }, 500, allowedOrigin);
  }
  if (!rateLimitAllowed) {
    return jsonResponse({ error: "too_many_booking_attempts" }, 429, allowedOrigin);
  }

  const { data, error } = await supabase.rpc("create_guest_appointment", {
    p_business_id: businessId,
    p_branch_id: branchId,
    p_staff_id: staffId,
    p_service_id: serviceId,
    p_option_ids: optionIds,
    p_starts_at: startsAt,
    p_full_name: fullName.trim(),
    p_phone: phone,
    p_email: typeof email === "string" ? email.trim() || null : null,
    p_notes: typeof notes === "string" ? notes.trim().slice(0, 1000) || null : null,
  });

  if (error) {
    const knownErrors = new Set([
      "invalid_phone",
      "invalid_full_name",
      "invalid_service_options",
      "service_not_available_for_staff",
      "minimum_advance_not_met",
      "maximum_advance_exceeded",
      "outside_working_hours",
      "staff_unavailable",
      "slot_unavailable",
      "appointment_in_past",
      "customer_identity_conflict",
      "guest_booking_disabled",
    ]);
    const publicCode = knownErrors.has(error.message) ? error.message : "booking_failed";
    console.error("Guest booking RPC failed:", error.code, error.message);
    return jsonResponse(
      { error: publicCode },
      publicCode === "slot_unavailable" ? 409 : 400,
      allowedOrigin,
    );
  }

  return jsonResponse({ appointment: data }, 201, allowedOrigin);
});
