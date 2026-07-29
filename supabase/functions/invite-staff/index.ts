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

type StaffServiceInput = {
  category: "male" | "female";
  name: string;
  priceAgorot: number;
  durationMinutes: number;
  description?: string;
};

const isStaffService = (value: unknown): value is StaffServiceInput => {
  if (!value || typeof value !== "object") return false;
  const service = value as Record<string, unknown>;
  return (
    (service.category === "male" || service.category === "female") &&
    typeof service.name === "string" &&
    service.name.trim().length >= 2 &&
    service.name.length <= 120 &&
    Number.isInteger(service.priceAgorot) &&
    Number(service.priceAgorot) >= 0 &&
    Number.isInteger(service.durationMinutes) &&
    Number(service.durationMinutes) >= 5 &&
    Number(service.durationMinutes) <= 720 &&
    (service.description === undefined ||
      (typeof service.description === "string" && service.description.length <= 1000))
  );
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

  const { businessId, branchId, name, email, role, services } = payload;
  const normalizedEmail = typeof email === "string" ? email.trim().toLowerCase() : "";

  if (
    !isUuid(businessId) ||
    !isUuid(branchId) ||
    typeof name !== "string" ||
    name.trim().length < 2 ||
    name.length > 120 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail) ||
    (role !== "manager" && role !== "staff") ||
    !Array.isArray(services) ||
    services.length > 50 ||
    !services.every(isStaffService)
  ) {
    return jsonResponse({ error: "invalid_staff_payload" }, 400, allowedOrigin);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const appUrl = Deno.env.get("APP_URL") ?? allowedOrigin;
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

  const { data: ownerMembership, error: membershipError } = await admin
    .from("business_memberships")
    .select("role")
    .eq("business_id", businessId)
    .eq("user_id", userData.user.id)
    .eq("role", "owner")
    .eq("is_active", true)
    .maybeSingle();

  if (membershipError) {
    console.error("Owner membership check failed:", membershipError.message);
    return jsonResponse({ error: "staff_invite_failed" }, 500, allowedOrigin);
  }
  if (!ownerMembership) {
    return jsonResponse({ error: "permission_denied" }, 403, allowedOrigin);
  }

  const { data: usersPage, error: listUsersError } = await admin.auth.admin.listUsers({
    page: 1,
    perPage: 1000,
  });
  if (listUsersError) {
    console.error("Auth user lookup failed:", listUsersError.message);
    return jsonResponse({ error: "staff_invite_failed" }, 500, allowedOrigin);
  }

  let invitedUser = usersPage.users.find(
    (candidate) => candidate.email?.toLowerCase() === normalizedEmail,
  );
  let invitationSent = false;

  if (!invitedUser) {
    const { data: invitation, error: invitationError } =
      await admin.auth.admin.inviteUserByEmail(normalizedEmail, {
        data: { full_name: name.trim() },
        redirectTo: `${appUrl.replace(/\/$/, "")}/`,
      });
    if (invitationError || !invitation.user) {
      console.error("Auth invitation failed:", invitationError?.message);
      return jsonResponse(
        { error: invitationError?.status === 429 ? "email_rate_limited" : "staff_invite_failed" },
        invitationError?.status === 429 ? 429 : 400,
        allowedOrigin,
      );
    }
    invitedUser = invitation.user;
    invitationSent = true;
  }

  const { data: existingTargetMembership, error: targetMembershipError } = await admin
    .from("business_memberships")
    .select("role")
    .eq("business_id", businessId)
    .eq("user_id", invitedUser.id)
    .eq("is_active", true)
    .maybeSingle();
  if (targetMembershipError) {
    console.error("Target membership lookup failed:", targetMembershipError.message);
    return jsonResponse({ error: "staff_invite_failed" }, 500, allowedOrigin);
  }
  if (existingTargetMembership?.role === "owner") {
    return jsonResponse({ error: "cannot_change_owner" }, 409, allowedOrigin);
  }

  const existingAppMetadata =
    invitedUser.app_metadata && typeof invitedUser.app_metadata === "object"
      ? invitedUser.app_metadata
      : {};
  const existingBusinessRoles =
    existingAppMetadata.business_roles &&
      typeof existingAppMetadata.business_roles === "object"
      ? existingAppMetadata.business_roles as Record<string, unknown>
      : {};

  const { error: metadataError } = await admin.auth.admin.updateUserById(invitedUser.id, {
    app_metadata: {
      ...existingAppMetadata,
      business_roles: {
        ...existingBusinessRoles,
        [businessId]: role,
      },
    },
  });
  if (metadataError) {
    console.error("Auth app_metadata update failed:", metadataError.message);
    return jsonResponse({ error: "staff_invite_failed" }, 500, allowedOrigin);
  }

  const { data: staffId, error: provisionError } = await admin.rpc(
    "provision_invited_staff",
    {
      p_business_id: businessId,
      p_branch_id: branchId,
      p_user_id: invitedUser.id,
      p_name: name.trim(),
      p_role: role,
      p_services: services,
    },
  );
  if (provisionError) {
    console.error("Staff provisioning failed:", provisionError.code, provisionError.message);
    return jsonResponse({ error: "staff_invite_failed" }, 500, allowedOrigin);
  }

  return jsonResponse({ ok: true, staffId, invitationSent }, 201, allowedOrigin);
});
