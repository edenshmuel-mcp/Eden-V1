import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.110.9";
import {
  corsHeaders,
  corsPreflightResponse,
  resolveAllowedOrigin,
} from "../_shared/cors.ts";
import {
  isStaffGender,
  normalizeProfessionalBio,
} from "../_shared/staff-profile.ts";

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

type BusinessRole = "owner" | "manager" | "staff";

const isBusinessRole = (value: unknown): value is BusinessRole =>
  value === "owner" || value === "manager" || value === "staff";

const mapProvisionError = (message: string | undefined) => {
  if (message === "permission_denied") return { error: message, status: 403 };
  if (message === "pin_not_unique" || message === "cannot_change_owner") {
    return { error: message, status: 409 };
  }
  if (
    message === "invalid_pin" ||
    message === "invalid_staff_name" ||
    message === "invalid_staff_role" ||
    message === "invalid_staff_gender" ||
    message === "invalid_staff_bio" ||
    message === "invalid_branch" ||
    message === "invalid_auth_user"
  ) {
    return { error: message, status: 400 };
  }
  return { error: "staff_creation_failed", status: 500 };
};

Deno.serve(async (request) => {
  const requestOrigin = request.headers.get("origin");
  const configuredOrigins = Deno.env.get("APP_ALLOWED_ORIGINS") ??
    "http://localhost:3000,http://127.0.0.1:3000";
  const allowedOrigin = resolveAllowedOrigin(requestOrigin, configuredOrigins);

  if (request.method === "OPTIONS") {
    return corsPreflightResponse(allowedOrigin);
  }

  if (request.method !== "POST" || !allowedOrigin) {
    return jsonResponse({ error: "request_not_allowed" }, 403, allowedOrigin);
  }

  const contentLength = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(contentLength) && contentLength > 4096) {
    return jsonResponse({ error: "invalid_staff_payload" }, 413, allowedOrigin);
  }

  const authorization = request.headers.get("authorization");
  if (!authorization?.startsWith("Bearer ")) {
    return jsonResponse({ error: "session_expired" }, 401, allowedOrigin);
  }

  let payload: Record<string, unknown>;
  try {
    payload = await request.json();
  } catch {
    return jsonResponse({ error: "invalid_json" }, 400, allowedOrigin);
  }

  const { businessId, branchId, name, role, pin, gender, bio } = payload;
  const normalizedBio = normalizeProfessionalBio(bio);
  if (
    !isUuid(businessId) ||
    !isUuid(branchId) ||
    typeof name !== "string" ||
    name.trim().length < 2 ||
    name.length > 120 ||
    !isBusinessRole(role) ||
    !isStaffGender(gender) ||
    !normalizedBio.ok ||
    typeof pin !== "string" ||
    !/^\d{6}$/.test(pin)
  ) {
    return jsonResponse({ error: "invalid_staff_payload" }, 400, allowedOrigin);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceRoleKey) {
    console.error("Missing Supabase Edge Function runtime secrets.");
    return jsonResponse({ error: "server_configuration_error" }, 500, allowedOrigin);
  }

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
    },
  });

  const token = authorization.slice("Bearer ".length);
  const { data: userData, error: userError } = await admin.auth.getUser(token);
  if (userError || !userData.user) {
    return jsonResponse({ error: "session_expired" }, 401, allowedOrigin);
  }

  const { data: actorMembership, error: membershipError } = await admin
    .from("business_memberships")
    .select("role")
    .eq("business_id", businessId)
    .eq("user_id", userData.user.id)
    .eq("is_active", true)
    .maybeSingle();

  if (membershipError) {
    console.error("Staff creator membership check failed.");
    return jsonResponse({ error: "staff_creation_failed" }, 500, allowedOrigin);
  }
  if (
    !actorMembership ||
    (actorMembership.role !== "owner" && actorMembership.role !== "manager") ||
    (actorMembership.role === "manager" && role === "owner")
  ) {
    return jsonResponse({ error: "permission_denied" }, 403, allowedOrigin);
  }

  const technicalEmail = `staff-${crypto.randomUUID()}@mastertor.invalid`;
  const technicalPassword = `Aa1!${crypto.randomUUID()}`;
  const { data: createdUser, error: createUserError } = await admin.auth.admin.createUser({
    email: technicalEmail,
    password: technicalPassword,
    email_confirm: true,
    user_metadata: { full_name: name.trim() },
  });

  if (createUserError || !createdUser.user) {
    console.error("Technical staff account creation failed.");
    return jsonResponse({ error: "staff_auth_creation_failed" }, 500, allowedOrigin);
  }

  const { data: staffId, error: provisionError } = await admin.rpc(
    "provision_staff_with_profile",
    {
      p_actor_user_id: userData.user.id,
      p_business_id: businessId,
      p_branch_id: branchId,
      p_user_id: createdUser.user.id,
      p_name: name.trim(),
      p_role: role,
      p_pin: pin,
      p_gender: gender,
      p_bio: normalizedBio.value,
    },
  );

  if (provisionError) {
    const { error: cleanupError } = await admin.auth.admin.deleteUser(createdUser.user.id);
    if (cleanupError) console.error("Technical staff account cleanup failed.");
    const mapped = mapProvisionError(provisionError.message);
    return jsonResponse({ error: mapped.error }, mapped.status, allowedOrigin);
  }

  const provisioned = staffId as {
    staffId?: string;
    avatarPoolExhausted?: boolean;
  } | null;

  if (!provisioned?.staffId) {
    const { error: cleanupError } = await admin.auth.admin.deleteUser(createdUser.user.id);
    if (cleanupError) console.error("Technical staff account cleanup failed.");
    return jsonResponse({ error: "staff_creation_failed" }, 500, allowedOrigin);
  }

  return jsonResponse({
    ok: true,
    staffId: provisioned.staffId,
    avatarPoolExhausted: Boolean(provisioned.avatarPoolExhausted),
  }, 201, allowedOrigin);
});
