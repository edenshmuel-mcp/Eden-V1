import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import {
  createClient,
  type SupabaseClient,
} from "npm:@supabase/supabase-js@2.110.9";
import {
  corsHeaders,
  corsPreflightResponse,
  resolveAllowedOrigin,
} from "../_shared/cors.ts";
import {
  buildBookingWhatsAppMessage,
  getBookingNotificationGate,
  isProductionNotificationOrigin,
  randomActionToken,
  sendGreenApiMessage,
  sha256Hex,
} from "../_shared/green-api.ts";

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
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
    .test(value);

const sha256 = async (value: string) => {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(value),
  );
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
};

type NotificationStatus =
  | "sent"
  | "disabled"
  | "not_configured"
  | "non_production_origin"
  | "before_activation"
  | "demo_skipped"
  | "duplicate"
  | "failed";

const sendBookingWhatsApp = async (
  admin: SupabaseClient,
  supabaseUrl: string,
  appointment: Record<string, unknown>,
  customerPhone: string,
  requestOrigin: string,
): Promise<NotificationStatus> => {
  const appointmentId = String(appointment.id || "");
  const staffId = String(appointment.staffId || "");
  const serviceId = String(appointment.serviceId || "");
  const [appointmentResult, staffResult, serviceResult] = await Promise.all([
    admin
      .from("appointments")
      .select("created_at, starts_at, price_agorot, notes")
      .eq("id", appointmentId)
      .maybeSingle(),
    admin.from("staff_profiles").select("display_name").eq("id", staffId)
      .maybeSingle(),
    admin.from("services").select("name").eq("id", serviceId).maybeSingle(),
  ]);

  const lookupError = appointmentResult.error ||
    staffResult.error ||
    serviceResult.error;
  if (lookupError) {
    console.error("Green API notification lookup failed:", lookupError.message);
    return "failed";
  }

  const appointmentRow = appointmentResult.data as {
    created_at?: string;
    starts_at?: string;
    price_agorot?: number;
    notes?: string | null;
  } | null;
  const staff = staffResult.data as { display_name?: string } | null;
  const service = serviceResult.data as { name?: string } | null;
  if (!appointmentRow?.created_at || !appointmentRow.starts_at) return "failed";

  const gate = getBookingNotificationGate({
    enabledValue: Deno.env.get("GREEN_API_ENABLED"),
    activeFromValue: Deno.env.get("GREEN_API_NOTIFICATIONS_ACTIVE_FROM"),
    appointmentCreatedAt: appointmentRow.created_at,
    appointmentNotes: appointmentRow.notes,
  });
  if (gate !== "eligible") return gate;
  if (!isProductionNotificationOrigin(requestOrigin, Deno.env.get("APP_URL"))) {
    return "non_production_origin";
  }

  const instanceId = Deno.env.get("GREEN_API_ID_INSTANCE")?.trim();
  const apiToken = Deno.env.get("GREEN_API_TOKEN_INSTANCE")?.trim();
  if (!instanceId || !apiToken) return "not_configured";

  const { error: notificationError } = await admin
    .from("appointment_notifications")
    .insert({
      appointment_id: appointmentId,
      channel: "whatsapp",
      kind: "booking_confirmation",
      status: "pending",
    });
  if (notificationError?.code === "23505") return "duplicate";
  if (notificationError) {
    console.error(
      "WhatsApp notification claim failed:",
      notificationError.code,
    );
    return "failed";
  }

  const confirmationToken = randomActionToken();
  const cancellationToken = randomActionToken();
  const expiresAt = appointmentRow.starts_at;
  const { error: tokenError } = await admin.from("appointment_action_tokens")
    .insert([
      {
        appointment_id: appointmentId,
        action: "confirm",
        token_hash: await sha256Hex(confirmationToken),
        expires_at: expiresAt,
      },
      {
        appointment_id: appointmentId,
        action: "cancel",
        token_hash: await sha256Hex(cancellationToken),
        expires_at: expiresAt,
      },
    ]);
  if (tokenError) {
    console.error("Appointment action token creation failed:", tokenError.code);
    await admin.from("appointment_notifications").update({
      status: "failed",
      error_code: "token_creation_failed",
    }).eq("appointment_id", appointmentId).eq("kind", "booking_confirmation");
    return "failed";
  }

  const actionBaseUrl = `${
    supabaseUrl.replace(/\/$/, "")
  }/functions/v1/appointment-action`;
  const message = buildBookingWhatsAppMessage({
    customerName: String(appointment.customerName || ""),
    staffName: staff?.display_name || "צוות המספרה",
    serviceName: service?.name || "טיפול שיער",
    startsAt: appointmentRow.starts_at,
    priceAgorot: Number(appointmentRow.price_agorot || 0),
    confirmationUrl: `${actionBaseUrl}?action=confirm&token=${
      encodeURIComponent(confirmationToken)
    }`,
    cancellationUrl: `${actionBaseUrl}?action=cancel&token=${
      encodeURIComponent(cancellationToken)
    }`,
  });
  const sendResult = await sendGreenApiMessage({
    apiBaseUrl: Deno.env.get("GREEN_API_BASE_URL") ||
      "https://api.green-api.com",
    instanceId,
    apiToken,
    phone: customerPhone,
    message,
  });

  if (sendResult.status === "sent") {
    await admin.from("appointment_notifications").update({
      status: "sent",
      provider_message_id: sendResult.providerMessageId,
      sent_at: new Date().toISOString(),
    }).eq("appointment_id", appointmentId).eq("kind", "booking_confirmation");
    return "sent";
  }

  await admin.from("appointment_notifications").update({
    status: "failed",
    error_code: sendResult.status === "invalid_phone"
      ? "invalid_phone"
      : "provider_failed",
  }).eq("appointment_id", appointmentId).eq("kind", "booking_confirmation");
  return "failed";
};

Deno.serve(async (request) => {
  const requestOrigin = request.headers.get("origin");
  const configuredOrigins = Deno.env.get("APP_ALLOWED_ORIGINS") ?? "";
  const allowedOrigin = resolveAllowedOrigin(requestOrigin, configuredOrigins);

  if (request.method === "OPTIONS") {
    return corsPreflightResponse(allowedOrigin);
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
    bookingMode,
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
    (bookingMode !== undefined &&
      bookingMode !== "guest" &&
      bookingMode !== "authenticated") ||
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
    return jsonResponse(
      { error: "invalid_booking_payload" },
      400,
      allowedOrigin,
    );
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const publishableKey = Deno.env.get("SUPABASE_ANON_KEY") ||
    Deno.env.get("SUPABASE_PUBLISHABLE_KEY");

  if (!supabaseUrl || !serviceRoleKey) {
    console.error("Missing Supabase Edge Function runtime secrets.");
    return jsonResponse(
      { error: "server_configuration_error" },
      500,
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

  const authenticatedBooking = bookingMode === "authenticated";
  let data: unknown;
  let error: { code?: string; message: string } | null = null;

  if (authenticatedBooking) {
    const authorization = request.headers.get("authorization");
    const accessToken = authorization?.replace(/^Bearer\s+/i, "").trim();
    if (!accessToken || !publishableKey) {
      return jsonResponse({ error: "session_expired" }, 401, allowedOrigin);
    }

    const { data: userData, error: userError } = await admin.auth.getUser(
      accessToken,
    );
    if (userError || !userData.user) {
      return jsonResponse({ error: "session_expired" }, 401, allowedOrigin);
    }

    const userClient = createClient(supabaseUrl, publishableKey, {
      global: { headers: { Authorization: `Bearer ${accessToken}` } },
      auth: {
        autoRefreshToken: false,
        persistSession: false,
        detectSessionInUrl: false,
      },
    });
    const authenticatedResult = await userClient.rpc(
      "create_authenticated_appointment",
      {
        p_business_id: businessId,
        p_branch_id: branchId,
        p_staff_id: staffId,
        p_service_id: serviceId,
        p_option_ids: optionIds,
        p_starts_at: startsAt,
        p_full_name: fullName.trim(),
        p_phone: phone,
        p_notes: typeof notes === "string"
          ? notes.trim().slice(0, 1000) || null
          : null,
      },
    );
    data = authenticatedResult.data;
    error = authenticatedResult.error;
  } else {
    const forwardedFor = request.headers.get("x-forwarded-for")
      ?.split(",")[0]
      ?.trim();
    const clientAddress = request.headers.get("cf-connecting-ip") ||
      forwardedFor ||
      "unknown";
    const phoneDigits = phone.replace(/[^0-9]/g, "");
    const fingerprint = await sha256(`${clientAddress}|${phoneDigits}`);
    const { data: rateLimitAllowed, error: rateLimitError } = await admin.rpc(
      "consume_guest_booking_rate_limit",
      { p_fingerprint: fingerprint },
    );
    if (rateLimitError) {
      console.error("Guest rate-limit check failed:", rateLimitError.message);
      return jsonResponse({ error: "booking_failed" }, 500, allowedOrigin);
    }
    if (!rateLimitAllowed) {
      return jsonResponse(
        { error: "too_many_booking_attempts" },
        429,
        allowedOrigin,
      );
    }

    const guestResult = await admin.rpc("create_guest_appointment", {
      p_business_id: businessId,
      p_branch_id: branchId,
      p_staff_id: staffId,
      p_service_id: serviceId,
      p_option_ids: optionIds,
      p_starts_at: startsAt,
      p_full_name: fullName.trim(),
      p_phone: phone,
      p_email: typeof email === "string" ? email.trim() || null : null,
      p_notes: typeof notes === "string"
        ? notes.trim().slice(0, 1000) || null
        : null,
    });
    data = guestResult.data;
    error = guestResult.error;
  }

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
      "permission_denied",
      "session_expired",
    ]);
    const publicCode = knownErrors.has(error.message)
      ? error.message
      : "booking_failed";
    console.error("Booking RPC failed:", error.code, error.message);
    return jsonResponse(
      { error: publicCode },
      publicCode === "slot_unavailable"
        ? 409
        : publicCode === "permission_denied"
        ? 403
        : publicCode === "session_expired"
        ? 401
        : 400,
      allowedOrigin,
    );
  }

  const appointment = data as Record<string, unknown>;
  const whatsAppStatus = await sendBookingWhatsApp(
    admin,
    supabaseUrl,
    appointment,
    phone,
    allowedOrigin,
  );

  return jsonResponse(
    {
      appointment,
      notification: { whatsApp: whatsAppStatus },
    },
    201,
    allowedOrigin,
  );
});
