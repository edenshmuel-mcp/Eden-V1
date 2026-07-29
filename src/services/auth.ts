import type { AuthChangeEvent, Session } from "@supabase/supabase-js";
import { MASTER_TOR_BUSINESS_ID } from "../lib/constants";
import { requireSupabaseConfiguration, supabase } from "../lib/supabase";
import type { AppUserContext, BusinessRole } from "../types/backend";
import { throwIfError } from "./errors";

const appUrl = () =>
  (import.meta.env.VITE_APP_URL || window.location.origin).replace(/\/$/, "");

export async function signUpWithEmail(
  email: string,
  password: string,
  fullName: string,
) {
  requireSupabaseConfiguration();
  const { data, error } = await supabase.auth.signUp({
    email: email.trim().toLowerCase(),
    password,
    options: {
      data: { full_name: fullName.trim() },
      emailRedirectTo: `${appUrl()}/#customer-home`,
    },
  });
  throwIfError(error);
  return data;
}

export async function signInWithEmail(email: string, password: string) {
  requireSupabaseConfiguration();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim().toLowerCase(),
    password,
  });
  throwIfError(error);
  return data;
}

export async function signInWithDemoPin(pin: string) {
  requireSupabaseConfiguration();
  const { data, error } = await supabase.functions.invoke("demo-pin-login", {
    body: { pin },
  });

  if (error) {
    let errorCode = error.message || "pin_login_unavailable";
    if ("context" in error && error.context instanceof Response) {
      try {
        const responseBody = await error.context.json() as { error?: string };
        errorCode = responseBody.error || errorCode;
      } catch {
        // Keep the stable fallback when the Edge Function returns no JSON body.
      }
    }
    throw new Error(errorCode);
  }

  const tokenHash =
    data && typeof data.tokenHash === "string" ? data.tokenHash : "";
  if (!tokenHash) {
    throw new Error("pin_login_unavailable");
  }

  const verification = await supabase.auth.verifyOtp({
    token_hash: tokenHash,
    type: "magiclink",
  });
  throwIfError(verification.error);
  return verification.data;
}

export async function signInWithProvider(provider: "google" | "apple") {
  requireSupabaseConfiguration();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider,
    options: {
      redirectTo: `${appUrl()}/`,
    },
  });
  throwIfError(error);
  return data;
}

export async function requestPasswordReset(email: string) {
  requireSupabaseConfiguration();
  const { error } = await supabase.auth.resetPasswordForEmail(
    email.trim().toLowerCase(),
    { redirectTo: `${appUrl()}/#password-recovery` },
  );
  throwIfError(error);
}

export async function updatePassword(password: string) {
  requireSupabaseConfiguration();
  const { error } = await supabase.auth.updateUser({ password });
  throwIfError(error);
}

export async function signOut() {
  const { error } = await supabase.auth.signOut();
  throwIfError(error);
}

export async function getCurrentUserContext(
  sessionOverride?: Session | null,
): Promise<AppUserContext | null> {
  requireSupabaseConfiguration();
  const sessionResult = sessionOverride === undefined
    ? await supabase.auth.getSession()
    : { data: { session: sessionOverride }, error: null };
  throwIfError(sessionResult.error);

  const session = sessionResult.data.session;
  if (!session?.user) return null;

  const [profileResult, membershipResult, staffResult] = await Promise.all([
    supabase
      .from("profiles")
      .select("full_name")
      .eq("id", session.user.id)
      .maybeSingle(),
    supabase
      .from("business_memberships")
      .select("business_id, role")
      .eq("business_id", MASTER_TOR_BUSINESS_ID)
      .eq("user_id", session.user.id)
      .eq("is_active", true)
      .maybeSingle(),
    supabase.rpc("get_my_staff_id", {
      p_business_id: MASTER_TOR_BUSINESS_ID,
    }),
  ]);

  throwIfError(profileResult.error);
  throwIfError(membershipResult.error);
  throwIfError(staffResult.error);

  const membership = membershipResult.data as
    | { business_id: string; role: BusinessRole }
    | null;
  const profile = profileResult.data as { full_name: string } | null;
  const staffId = staffResult.data as string | null;

  return {
    user: session.user,
    session,
    email: session.user.email || "",
    name:
      profile?.full_name ||
      String(session.user.user_metadata?.full_name || "") ||
      session.user.email ||
      "לקוח",
    role: membership?.role || "customer",
    businessId: membership?.business_id,
    staffId: staffId || undefined,
  };
}

export function subscribeToAuth(
  callback: (event: AuthChangeEvent, context: AppUserContext | null) => void,
) {
  const {
    data: { subscription },
  } = supabase.auth.onAuthStateChange((event, session) => {
    window.setTimeout(async () => {
      try {
        callback(event, await getCurrentUserContext(session));
      } catch {
        callback(event, null);
      }
    }, 0);
  });

  return () => subscription.unsubscribe();
}

export async function setQuickPin(pin: string) {
  const { error } = await supabase.rpc("set_staff_pin", { p_pin: pin });
  throwIfError(error);
}

export async function verifyQuickPin(pin: string) {
  const { data, error } = await supabase.rpc("verify_staff_pin", { p_pin: pin });
  throwIfError(error);
  return Boolean(data);
}
