import React, { useState } from "react";
import {
  Check,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  Scissors,
  Sparkles,
} from "lucide-react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faApple, faGoogle } from "@fortawesome/free-brands-svg-icons";
import {
  requestPasswordReset,
  signInWithEmail,
  signInWithPin,
  signInWithProvider,
  signUpWithEmail,
  updatePassword,
} from "../../services/auth";
import { getPublicErrorMessage } from "../../services/errors";
import { isSupabaseConfigured } from "../../lib/supabase";

interface AuthPageProps {
  onAuthSuccess: () => void | Promise<void>;
  onContinueAsGuest: () => void;
  passwordRecovery?: boolean;
  onPasswordRecoveryComplete?: () => void | Promise<void>;
}

export default function AuthPage({
  onAuthSuccess,
  onContinueAsGuest,
  passwordRecovery = false,
  onPasswordRecoveryComplete,
}: AuthPageProps) {
  const [activeTab, setActiveTab] = useState<"login" | "register" | "pin">("login");
  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [pin, setPin] = useState("");
  const [agreeTerms, setAgreeTerms] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const googleAuthEnabled = import.meta.env.VITE_ENABLE_GOOGLE_AUTH === "true";
  const appleAuthEnabled = import.meta.env.VITE_ENABLE_APPLE_AUTH === "true";
  const socialAuthEnabled = googleAuthEnabled || appleAuthEnabled;

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    setMessage("");

    if (activeTab === "register" && !agreeTerms) {
      setError("יש לאשר את תנאי השימוש ומדיניות הפרטיות.");
      return;
    }

    setLoading(true);
    try {
      if (activeTab === "register") {
        const result = await signUpWithEmail(email, password, fullName);
        if (!result.session) {
          setMessage("נשלח אליך אימייל אימות. לאחר האימות אפשר לחזור ולהתחבר.");
          return;
        }
      } else {
        await signInWithEmail(email, password);
      }
      await onAuthSuccess();
    } catch (submissionError) {
      setError(
        getPublicErrorMessage(
          submissionError,
          activeTab === "login"
            ? "האימייל או הסיסמה אינם נכונים."
            : "לא הצלחנו ליצור את החשבון. אפשר לנסות שוב.",
        ),
      );
    } finally {
      setLoading(false);
    }
  };

  const handleSocialClick = async (provider: "google" | "apple") => {
    setError("");
    setLoading(true);
    try {
      await signInWithProvider(provider);
    } catch (providerError) {
      setError(
        getPublicErrorMessage(
          providerError,
          provider === "google"
            ? "Google Login עדיין לא הוגדר בפרויקט Supabase."
            : "Apple Login עדיין לא הוגדר בפרויקט Supabase.",
        ),
      );
      setLoading(false);
    }
  };

  const handlePinSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    setMessage("");

    if (!/^\d{6}$/.test(pin)) {
      setError("יש להזין קוד PIN בן 6 ספרות.");
      return;
    }

    setLoading(true);
    try {
      await signInWithPin(pin);
      await onAuthSuccess();
    } catch (pinError) {
      setError(
        getPublicErrorMessage(
          pinError,
          "לא הצלחנו להיכנס לאזור הניהול באמצעות ה־PIN.",
        ),
      );
    } finally {
      setLoading(false);
    }
  };

  const handlePasswordReset = async () => {
    if (!email.trim()) {
      setError("יש להזין כתובת אימייל לפני בקשת שחזור סיסמה.");
      return;
    }
    setLoading(true);
    setError("");
    setMessage("");
    try {
      await requestPasswordReset(email);
      setMessage("קישור לשחזור הסיסמה נשלח לאימייל.");
    } catch (resetError) {
      setError(getPublicErrorMessage(resetError, "לא הצלחנו לשלוח קישור לשחזור."));
    } finally {
      setLoading(false);
    }
  };

  const handleRecoverySubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    setMessage("");
    if (password.length < 8) {
      setError("הסיסמה החדשה חייבת לכלול לפחות 8 תווים.");
      return;
    }
    if (password !== confirmPassword) {
      setError("הסיסמאות אינן תואמות.");
      return;
    }

    setLoading(true);
    try {
      await updatePassword(password);
      setMessage("הסיסמה עודכנה בהצלחה.");
      await onPasswordRecoveryComplete?.();
    } catch (recoveryError) {
      setError(
        getPublicErrorMessage(
          recoveryError,
          "לא הצלחנו לעדכן את הסיסמה. ייתכן שקישור השחזור פג.",
        ),
      );
    } finally {
      setLoading(false);
    }
  };

  if (passwordRecovery) {
    return (
      <div className="auth-page">
        <div className="auth-shell">
          <div className="auth-brand">
            <div><Scissors aria-hidden="true" /></div>
            <h2 className="text-4xl font-extrabold text-[#1f2937] tracking-tight">
              מאסטר-תור
            </h2>
            <p className="text-sm text-[#4b5563]">בחירת סיסמה חדשה לחשבון</p>
          </div>
          <div className="auth-card">
            <form onSubmit={handleRecoverySubmit} className="space-y-5">
              <div className="space-y-1.5">
                <label htmlFor="recovery-password" className="text-xs font-semibold text-[#374151]">
                  סיסמה חדשה
                </label>
                <input
                  id="recovery-password"
                  type={showPassword ? "text" : "password"}
                  required
                  minLength={8}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  autoComplete="new-password"
                  className="w-full rounded-2xl border border-[#e5e7eb] bg-[#f9fafb] px-4 py-3.5 text-left text-sm outline-none focus:border-brand-purple"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="recovery-confirm" className="text-xs font-semibold text-[#374151]">
                  אימות סיסמה
                </label>
                <input
                  id="recovery-confirm"
                  type={showPassword ? "text" : "password"}
                  required
                  minLength={8}
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  autoComplete="new-password"
                  className="w-full rounded-2xl border border-[#e5e7eb] bg-[#f9fafb] px-4 py-3.5 text-left text-sm outline-none focus:border-brand-purple"
                />
              </div>
              <button
                type="button"
                onClick={() => setShowPassword((visible) => !visible)}
                className="text-xs font-semibold text-brand-purple hover:underline"
              >
                {showPassword ? "הסתרת הסיסמאות" : "הצגת הסיסמאות"}
              </button>
              {error && (
                <p className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-semibold text-rose-700">
                  {error}
                </p>
              )}
              {message && (
                <p className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold text-emerald-700">
                  {message}
                </p>
              )}
              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-2xl bg-brand-purple py-4 text-sm font-semibold text-white disabled:opacity-60"
              >
                {loading ? "מעדכן סיסמה..." : "שמירת הסיסמה החדשה"}
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="auth-page">
      <div className="auth-shell">
        <div className="auth-brand">
          <div>
            <Scissors aria-hidden="true" />
          </div>
          <h2 className="text-4xl font-extrabold text-[#1f2937] tracking-tight">
            מאסטר-תור
          </h2>
          <p className="text-sm text-[#4b5563] font-normal max-w-sm mx-auto leading-relaxed">
            ניהול תורים לעסקי יופי ובריאות
          </p>
        </div>

        <div className="auth-card">
          <div className="grid grid-cols-3 p-1 bg-[#f3f4f6] rounded-2xl mb-8">
            <button
              type="button"
              onClick={() => {
                setActiveTab("login");
                setError("");
                setMessage("");
              }}
              className={`flex-1 py-3 text-sm font-semibold text-center rounded-xl transition-all duration-300 ${
                activeTab === "login"
                  ? "bg-white text-brand-purple shadow-sm font-bold scale-[1.01]"
                  : "text-[#6b7280] hover:text-[#1f2937]"
              }`}
            >
              כניסה
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab("register");
                setError("");
                setMessage("");
              }}
              className={`flex-1 py-3 text-sm font-semibold text-center rounded-xl transition-all duration-300 ${
                activeTab === "register"
                  ? "bg-white text-brand-purple shadow-sm font-bold scale-[1.01]"
                  : "text-[#6b7280] hover:text-[#1f2937]"
              }`}
            >
              הרשמה
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab("pin");
                setError("");
                setMessage("");
              }}
              className={`py-3 px-1 text-xs sm:text-sm font-semibold text-center rounded-xl transition-all duration-300 ${
                activeTab === "pin"
                  ? "bg-white text-brand-purple shadow-sm font-bold scale-[1.01]"
                  : "text-[#6b7280] hover:text-[#1f2937]"
              }`}
            >
              כניסת אדמין
            </button>
          </div>

          {!isSupabaseConfigured && (
            <p className="mb-5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs font-semibold text-amber-800">
              יש להגדיר את משתני Supabase בקובץ הסביבה לפני התחברות.
            </p>
          )}

          <form
            onSubmit={activeTab === "pin" ? handlePinSubmit : handleSubmit}
            className="space-y-5"
          >
            {activeTab === "pin" ? (
              <>
                <div className="rounded-2xl border border-brand-purple/20 bg-brand-purple/5 p-4 text-center">
                  <KeyRound className="mx-auto mb-2 h-6 w-6 text-brand-purple" aria-hidden="true" />
                  <p className="text-sm font-black text-[#1f2937]">כניסה מהירה לאזור הניהול</p>
                  <p className="mt-1 text-xs text-[#6b7280]">מיועד להדגמת מערכת מאסטר־תור</p>
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="admin-pin" className="block text-xs font-semibold text-[#374151] mr-1">
                    קוד PIN
                  </label>
                  <div className="relative">
                    <input
                      id="admin-pin"
                      type="password"
                      required
                      inputMode="numeric"
                      pattern="[0-9]{6}"
                      minLength={6}
                      maxLength={6}
                      placeholder="••••••"
                      value={pin}
                      onChange={(event) => setPin(event.target.value.replace(/\D/g, "").slice(0, 6))}
                      autoComplete="one-time-code"
                      className="w-full rounded-2xl border border-[#e5e7eb] bg-[#f9fafb] px-12 py-3.5 text-center text-xl font-black tracking-[0.45em] outline-none transition-all duration-200 focus:border-brand-purple focus:bg-white"
                      aria-describedby="admin-pin-hint"
                    />
                    <KeyRound className="pointer-events-none absolute right-4 top-1/2 h-5 w-5 -translate-y-1/2 text-[#9ca3af]" aria-hidden="true" />
                  </div>
                  <p id="admin-pin-hint" className="pt-1 text-center text-xs font-bold text-brand-purple">
                    הזינו קוד כניסה בן 6 ספרות
                  </p>
                </div>
              </>
            ) : (
              <>
            {activeTab === "register" && (
              <div className="space-y-1.5">
                <label htmlFor="auth-full-name" className="text-xs font-semibold text-[#374151] block mr-1">
                  שם מלא
                </label>
                <div className="relative">
                  <input
                    id="auth-full-name"
                    type="text"
                    required
                    minLength={2}
                    maxLength={120}
                    placeholder="מתן אלון"
                    value={fullName}
                    onChange={(event) => setFullName(event.target.value)}
                    autoComplete="name"
                    className="w-full pl-4 pr-11 py-3.5 bg-[#f9fafb] border border-[#e5e7eb] focus:border-brand-purple focus:bg-white rounded-2xl text-sm outline-none transition-all duration-200 text-right"
                  />
                  <div className="absolute inset-y-0 right-0 pr-4 flex items-center pointer-events-none text-[#9ca3af]">
                    <Sparkles className="w-5 h-5 stroke-[1.5]" />
                  </div>
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              <label htmlFor="auth-email" className="text-xs font-semibold text-[#374151] block mr-1">
                כתובת אימייל
              </label>
              <div className="relative">
                <input
                  id="auth-email"
                  type="email"
                  required
                  placeholder="name@example.com"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  autoComplete="email"
                  className="w-full pl-4 pr-11 py-3.5 bg-[#f9fafb] border border-[#e5e7eb] focus:border-brand-purple focus:bg-white rounded-2xl text-sm outline-none transition-all duration-200 text-left dir-ltr"
                />
                <div className="absolute inset-y-0 right-0 pr-4 flex items-center pointer-events-none text-[#9ca3af]">
                  <Mail className="w-5 h-5 stroke-[1.5]" />
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between items-center px-1">
                <label htmlFor="auth-password" className="text-xs font-semibold text-[#374151]">
                  סיסמה
                </label>
                {activeTab === "login" && (
                  <button
                    type="button"
                    onClick={handlePasswordReset}
                    className="text-xs font-medium text-brand-purple hover:underline"
                  >
                    שכחת סיסמה?
                  </button>
                )}
              </div>
              <div className="relative">
                <input
                  id="auth-password"
                  type={showPassword ? "text" : "password"}
                  required
                  minLength={8}
                  placeholder="••••••••"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  autoComplete={activeTab === "login" ? "current-password" : "new-password"}
                  className="w-full pl-12 pr-11 py-3.5 bg-[#f9fafb] border border-[#e5e7eb] focus:border-brand-purple focus:bg-white rounded-2xl text-sm outline-none transition-all duration-200 text-left dir-ltr"
                />
                <div className="absolute inset-y-0 right-0 pr-4 flex items-center pointer-events-none text-[#9ca3af]">
                  <Lock className="w-5 h-5 stroke-[1.5]" />
                </div>
                <button
                  type="button"
                  onClick={() => setShowPassword((visible) => !visible)}
                  aria-label={showPassword ? "הסתרת סיסמה" : "הצגת סיסמה"}
                  className="absolute inset-y-0 left-0 pl-4 flex items-center text-[#9ca3af] hover:text-[#4b5563]"
                >
                  {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
            </div>

            {activeTab === "register" && (
              <div className="flex items-center gap-3 mt-2 pr-1">
                <button
                  type="button"
                  onClick={() => setAgreeTerms((accepted) => !accepted)}
                  aria-pressed={agreeTerms}
                  className={`w-5 h-5 rounded-lg border flex items-center justify-center transition-all duration-200 ${
                    agreeTerms
                      ? "bg-brand-purple border-brand-purple text-white shadow-xs"
                      : "border-[#d1d5db] bg-[#f9fafb] hover:border-brand-purple"
                  }`}
                >
                  {agreeTerms && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                </button>
                <span className="text-xs text-[#4b5563]">
                  אני מסכים/ה לתנאי השימוש ומדיניות הפרטיות
                </span>
              </div>
            )}
              </>
            )}

            {error && (
              <p className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-semibold text-rose-700">
                {error}
              </p>
            )}
            {message && (
              <p className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold text-emerald-700">
                {message}
              </p>
            )}

            <button
              type="submit"
              disabled={loading || !isSupabaseConfigured}
              className="w-full py-4 bg-brand-purple hover:bg-brand-purple-hover disabled:opacity-60 text-white rounded-2xl text-sm font-semibold tracking-wide transition-all duration-300 shadow-md flex items-center justify-center gap-2 cursor-pointer"
            >
              {loading
                ? "מתחבר..."
                : activeTab === "pin"
                  ? "כניסה לאזור הניהול"
                  : activeTab === "login"
                    ? "כניסה לחשבון"
                    : "יצירת חשבון חדש"}
            </button>
          </form>

          {socialAuthEnabled && activeTab !== "pin" && (
            <>
              <div className="relative my-6 text-center">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-[#e5e7eb]" />
                </div>
                <span className="relative px-4 text-xs font-medium text-[#9ca3af] bg-white">או</span>
              </div>

              <div className={`grid gap-4 ${googleAuthEnabled && appleAuthEnabled ? "grid-cols-2" : "grid-cols-1"}`}>
                {googleAuthEnabled && (
                  <button
                    type="button"
                    disabled={loading || !isSupabaseConfigured}
                    onClick={() => handleSocialClick("google")}
                    className="flex items-center justify-center gap-2.5 px-4 py-3 bg-[#f9fafb] hover:bg-[#f3f4f6] text-[#374151] border border-[#e5e7eb] rounded-2xl text-xs font-semibold disabled:opacity-60"
                  >
                    <FontAwesomeIcon icon={faGoogle} className="auth-provider-icon auth-provider-icon--google" />
                    <span>Google</span>
                  </button>
                )}
                {appleAuthEnabled && (
                  <button
                    type="button"
                    disabled={loading || !isSupabaseConfigured}
                    onClick={() => handleSocialClick("apple")}
                    className="flex items-center justify-center gap-2.5 px-4 py-3 bg-[#111827] hover:bg-black text-white rounded-2xl text-xs font-semibold disabled:opacity-60"
                  >
                    <FontAwesomeIcon icon={faApple} className="auth-provider-icon auth-provider-icon--apple" />
                    <span>Apple</span>
                  </button>
                )}
              </div>
            </>
          )}

          <button
            type="button"
            onClick={onContinueAsGuest}
            className="mt-5 w-full rounded-2xl border border-brand-purple/30 bg-brand-purple/5 px-4 py-3.5 text-sm font-black text-brand-purple hover:bg-brand-purple/10"
          >
            המשך כאורח לקביעת תור
          </button>
        </div>

        <div className="auth-footnote">
          <p className="text-xs text-[#9ca3af] font-light">
            ההתחברות והנתונים מאובטחים באמצעות Supabase Auth ו־RLS
          </p>
        </div>
      </div>
    </div>
  );
}
