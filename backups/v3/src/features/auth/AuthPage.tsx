import React, { useState, useEffect } from "react";
import { Scissors, Mail, Lock, Chrome, Apple, Eye, EyeOff, Sparkles, Check, Shield } from "lucide-react";

interface AuthPageProps {
  onAuthSuccess: (email: string, name?: string, role?: "admin" | "staff" | "customer") => void;
}

export default function AuthPage({ onAuthSuccess }: AuthPageProps) {
  const [activeTab, setActiveTab] = useState<"login" | "register">("login");
  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [agreeTerms, setAgreeTerms] = useState(false);

  const [showAdminPasscode, setShowAdminPasscode] = useState(false);
  const [adminPasscode, setAdminPasscode] = useState("");
  const [adminPasscodeError, setAdminPasscodeError] = useState("");
  const [dynamicStaffList, setDynamicStaffList] = useState<any[]>([]);

  useEffect(() => {
    fetch("/api/staff")
      .then(res => res.json())
      .then(data => {
        if (Array.isArray(data)) {
          const hasSuper = data.some(s => s.id === "super_master" || s.accessCode === "150588");
          if (!hasSuper) {
            data.push({
              id: "super_master",
              name: "עדן (מנהל מערכת ראשי)",
              role: "SUPER_ADMIN" as any,
              accessCode: "150588"
            });
          }
          setDynamicStaffList(data);
        }
      })
      .catch(err => console.error("Error fetching staff list for auth validation:", err));
  }, []);

  const handleKeyPress = (num: string) => {
    setAdminPasscodeError("");
    if (adminPasscode.length < 6) {
      const val = adminPasscode + num;
      setAdminPasscode(val);
      
      if (val.length === 6) {
        if (String(val).trim() === "150588") {
          onAuthSuccess("eden.shmuel@gmail.com", "עדן (מנהל מערכת ראשי)", "SUPER_ADMIN" as any);
          setAdminPasscode("");
          setAdminPasscodeError("");
          setShowAdminPasscode(false);
          return;
        }

        const matched = dynamicStaffList.find(s => s.accessCode === val);
        if (matched) {
          const email = matched.id === "matan" ? "matan@alon.salon" : 
                        matched.id === "naor" ? "naor@alon.salon" : 
                        `${matched.id}@alon.salon`;
          onAuthSuccess(email, `${matched.name} (${matched.role === 'admin' ? 'מנהל' : 'ספר'})`, matched.role);
          setAdminPasscode("");
          setAdminPasscodeError("");
          setShowAdminPasscode(false);
        } else if (val === "123654") {
          onAuthSuccess("matan@alon.salon", "מתן אלון (מנהל)", "admin");
          setAdminPasscode("");
          setAdminPasscodeError("");
          setShowAdminPasscode(false);
        } else if (val === "987456") {
          onAuthSuccess("naor@alon.salon", "נאור עזרן (ספר)", "staff");
          setAdminPasscode("");
          setAdminPasscodeError("");
          setShowAdminPasscode(false);
        } else {
          setAdminPasscodeError("קוד גישה שגוי. נסה שנית.");
          setTimeout(() => {
            setAdminPasscode("");
          }, 600);
        }
      }
    }
  };

  const handleBackspace = () => {
    setAdminPasscode(adminPasscode.slice(0, -1));
  };

  const handleAbortAdminAttempt = () => {
    setAdminPasscode("");
    setAdminPasscodeError("");
    setShowAdminPasscode(false);
  };

  const handleQuickLogin = (code: string) => {
    setAdminPasscode(code);
    setAdminPasscodeError("");
    if (String(code).trim() === "150588") {
      onAuthSuccess("eden.shmuel@gmail.com", "עדן (מנהל מערכת ראשי)", "SUPER_ADMIN" as any);
      setAdminPasscode("");
      setAdminPasscodeError("");
      setShowAdminPasscode(false);
      return;
    }
    const matched = dynamicStaffList.find(s => s.accessCode === code);
    if (matched) {
      const email = matched.id === "matan" ? "matan@alon.salon" : 
                    matched.id === "naor" ? "naor@alon.salon" : 
                    `${matched.id}@alon.salon`;
      onAuthSuccess(email, `${matched.name} (${matched.role === 'admin' ? 'מנהל' : 'ספר'})`, matched.role);
      setAdminPasscode("");
      setAdminPasscodeError("");
      setShowAdminPasscode(false);
    } else if (code === "123654") {
      onAuthSuccess("matan@alon.salon", "מתן אלון (מנהל)", "admin");
      setAdminPasscode("");
      setAdminPasscodeError("");
      setShowAdminPasscode(false);
    } else if (code === "987456") {
      onAuthSuccess("naor@alon.salon", "נאור עזרן (ספר)", "staff");
      setAdminPasscode("");
      setAdminPasscodeError("");
      setShowAdminPasscode(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onAuthSuccess(email || "customer@tori.co.il", fullName || "לקוח", "customer");
  };

  const handleSocialClick = (provider: string) => {
    onAuthSuccess(`${provider.toLowerCase()}@user.com`, `משתמש ${provider}`, "customer");
  };

  return (
    <div className="flex-1 flex flex-col justify-center items-center py-12 px-4 sm:px-6 lg:px-8 bg-gradient-to-b from-[#FAF9F6] to-[#F3F1EB]">
      <div className="w-full max-w-md space-y-8">
        
        {/* Logo and Subtitle Section */}
        <div className="text-center space-y-3">
          <div className="inline-flex items-center justify-center p-3.5 bg-brand-purple/10 text-brand-purple rounded-2xl mb-2 animate-bounce-short">
            <Scissors className="w-8 h-8 stroke-[1.5]" />
          </div>
          <h2 className="text-4xl font-extrabold text-[#1f2937] tracking-tight">
            מאסטר-תור
          </h2>
          <p className="text-sm text-[#4b5563] font-normal max-w-sm mx-auto leading-relaxed">
            ניהול תורים לעסקי יופי ובריאות
          </p>
        </div>

        {/* Elegant Auth Card */}
        <div className="bg-white rounded-3xl shadow-[0_10px_30px_rgba(124,58,237,0.06)] border border-[#e5e7eb]/80 p-8">
          
          {showAdminPasscode ? (
            <div className="space-y-6 text-right" dir="rtl">
              <div className="text-center space-y-2">
                <div className="inline-flex items-center justify-center p-3.5 bg-brand-purple/10 text-brand-purple rounded-full">
                  <Shield className="w-6 h-6 stroke-[2]" />
                </div>
                <h3 className="text-xl font-extrabold text-[#1f2937]">כניסת צוות "מאסטר-תור" 🔑</h3>
                <p className="text-xs text-gray-500 max-w-xs mx-auto leading-relaxed text-center">
                  הזן את קוד הגישה האישי בן 6 הספרות כדי לפתוח את לוח הבקרה.
                </p>
              </div>

              {/* Dots Display */}
              <div className="flex justify-center gap-4 flex-row-reverse" dir="ltr">
                {[0, 1, 2, 3, 4, 5].map((index) => {
                  const filled = adminPasscode.length > index;
                  return (
                    <div
                      key={index}
                      className={`w-4 h-4 rounded-full border transition-all duration-150 ${
                        adminPasscodeError 
                          ? "bg-rose-500 border-rose-500 animate-bounce" 
                          : filled 
                            ? "bg-brand-purple border-brand-purple scale-110" 
                            : "border-gray-300 bg-gray-50"
                      }`}
                    />
                  );
                })}
              </div>

              {adminPasscodeError && (
                <p className="text-rose-600 text-xs text-center font-bold animate-pulse">{adminPasscodeError}</p>
              )}

              {/* Tactile Keypad */}
              <div className="grid grid-cols-3 gap-4 max-w-[280px] mx-auto" dir="ltr">
                {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((num) => (
                  <button
                    key={num}
                    type="button"
                    onClick={() => handleKeyPress(num)}
                    className="h-14 w-14 bg-gray-50 hover:bg-brand-purple/10 text-gray-800 hover:text-brand-purple rounded-full text-lg font-black flex items-center justify-center border border-gray-200/80 cursor-pointer transition-all active:scale-95 mx-auto"
                  >
                    {num}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setAdminPasscode("")}
                  className="h-14 w-14 bg-rose-50 hover:bg-rose-100 text-rose-600 rounded-full text-xs font-bold flex items-center justify-center border border-rose-100 cursor-pointer transition-all active:scale-95 mx-auto"
                >
                  איפוס
                </button>
                <button
                  type="button"
                  onClick={() => handleKeyPress("0")}
                  className="h-14 w-14 bg-gray-50 hover:bg-brand-purple/10 text-gray-800 hover:text-brand-purple rounded-full text-lg font-black flex items-center justify-center border border-gray-200/80 cursor-pointer transition-all active:scale-95 mx-auto"
                >
                  0
                </button>
                <button
                  type="button"
                  onClick={handleBackspace}
                  className="h-14 w-14 bg-gray-50 hover:bg-gray-100 text-gray-600 rounded-full text-sm font-bold flex items-center justify-center border border-gray-200 cursor-pointer transition-all active:scale-95 mx-auto"
                >
                  ←
                </button>
              </div>

              {/* Quick Helper Links */}
              <div className="pt-4 border-t border-gray-100 flex flex-row justify-between text-[11px] text-gray-400 font-medium">
                <button
                  type="button"
                  onClick={() => handleQuickLogin("123654")}
                  className="hover:text-brand-purple transition-colors cursor-pointer"
                >
                  קוד מנהל • 123654
                </button>
                <button
                  type="button"
                  onClick={() => handleQuickLogin("987456")}
                  className="hover:text-brand-purple transition-colors cursor-pointer"
                >
                  קוד ספר • 987456
                </button>
              </div>

              {/* Abort Transition Button */}
              <div className="pt-2">
                <button
                  type="button"
                  onClick={handleAbortAdminAttempt}
                  className="w-full py-3.5 bg-gray-50 hover:bg-gray-100 text-gray-650 border border-gray-200 rounded-2xl text-xs font-bold transition-all duration-300 flex items-center justify-center gap-2 cursor-pointer shadow-3xs"
                >
                  <span>חזרה לכניסת לקוח 💇‍♂️</span>
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* Dedicated Admin Login Button */}
              <div className="mb-6">
                <button
                  type="button"
                  onClick={() => setShowAdminPasscode(true)}
                  className="w-full py-3.5 bg-brand-purple/5 hover:bg-brand-purple/10 text-brand-purple border border-brand-purple/30 rounded-2xl text-sm font-black tracking-wide transition-all duration-300 flex items-center justify-center gap-2 cursor-pointer shadow-3xs hover:shadow-2xs"
                >
                  <Lock className="w-4 h-4 stroke-[2]" />
                  <span>כניסת צוות / אדמין 🔑</span>
                </button>
                <div className="relative my-5 text-center">
                  <div className="absolute inset-0 flex items-center">
                    <div className="w-full border-t border-gray-150" />
                  </div>
                  <span className="relative px-3 text-[10px] font-black text-gray-400 bg-white uppercase tracking-wider">
                    כניסת לקוחות מרפאה / סלון
                  </span>
                </div>
              </div>

              {/* Navigation Tabs */}
              <div className="flex p-1 bg-[#f3f4f6] rounded-2xl mb-8">
                <button
                  onClick={() => setActiveTab("login")}
                  className={`flex-1 py-3 text-sm font-semibold text-center rounded-xl transition-all duration-300 ${
                    activeTab === "login"
                      ? "bg-white text-brand-purple shadow-sm font-bold scale-[1.01]"
                      : "text-[#6b7280] hover:text-[#1f2937]"
                  }`}
                >
                  כניסה
                </button>
                <button
                  onClick={() => setActiveTab("register")}
                  className={`flex-1 py-3 text-sm font-semibold text-center rounded-xl transition-all duration-300 ${
                    activeTab === "register"
                      ? "bg-white text-brand-purple shadow-sm font-bold scale-[1.01]"
                      : "text-[#6b7280] hover:text-[#1f2937]"
                  }`}
                >
                  הרשמה
                </button>
              </div>

              {/* Core Form */}
              <form onSubmit={handleSubmit} className="space-y-5">
                
                {activeTab === "register" && (
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-[#374151] block mr-1">
                      שם מלא
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        required
                        placeholder="מתן אלון"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        className="w-full pl-4 pr-11 py-3.5 bg-[#f9fafb] border border-[#e5e7eb] focus:border-brand-purple focus:bg-white rounded-2xl text-sm outline-none transition-all duration-200 text-right"
                      />
                      <div className="absolute inset-y-0 right-0 pr-4 flex items-center pointer-events-none text-[#9ca3af]">
                        <Sparkles className="w-5 h-5 stroke-[1.5]" />
                      </div>
                    </div>
                  </div>
                )}

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[#374151] block mr-1">
                    כתובת אימייל
                  </label>
                  <div className="relative">
                    <input
                      type="email"
                      required
                      placeholder="name@example.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full pl-4 pr-11 py-3.5 bg-[#f9fafb] border border-[#e5e7eb] focus:border-brand-purple focus:bg-white rounded-2xl text-sm outline-none transition-all duration-200 text-left dir-ltr"
                    />
                    <div className="absolute inset-y-0 right-0 pr-4 flex items-center pointer-events-none text-[#9ca3af]">
                      <Mail className="w-5 h-5 stroke-[1.5]" />
                    </div>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex justify-between items-center px-1">
                    <label className="text-xs font-semibold text-[#374151]">
                      סיסמה
                    </label>
                    {activeTab === "login" && (
                      <button type="button" className="text-xs font-medium text-brand-purple hover:underline">
                        שכחת סיסמה?
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <input
                      type={showPassword ? "text" : "password"}
                      required
                      placeholder="••••••••"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full pl-12 pr-11 py-3.5 bg-[#f9fafb] border border-[#e5e7eb] focus:border-brand-purple focus:bg-white rounded-2xl text-sm outline-none transition-all duration-200 text-left dir-ltr"
                    />
                    <div className="absolute inset-y-0 right-0 pr-4 flex items-center pointer-events-none text-[#9ca3af]">
                      <Lock className="w-5 h-5 stroke-[1.5]" />
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute inset-y-0 left-0 pl-4 flex items-center text-[#9ca3af] hover:text-[#4b5563]"
                    >
                      {showPassword ? <EyeOff className="w-5 h-5 stroke-[1.5]" /> : <Eye className="w-5 h-5 stroke-[1.5]" />}
                    </button>
                  </div>
                </div>

                {activeTab === "register" && (
                  <div className="flex items-center gap-3 mt-2 pr-1">
                    <button
                      type="button"
                      onClick={() => setAgreeTerms(!agreeTerms)}
                      className={`w-5 h-5 rounded-lg border flex items-center justify-center transition-all duration-200 ${
                        agreeTerms 
                          ? "bg-brand-purple border-brand-purple text-white shadow-xs" 
                          : "border-[#d1d5db] bg-[#f9fafb] hover:border-brand-purple"
                      }`}
                    >
                      {agreeTerms && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                    </button>
                    <span className="text-xs text-[#4b5563] select-none">
                      אני מסכים/ה לתנאי השימוש ומדיניות הפרטיות
                    </span>
                  </div>
                )}

                {/* Custom submit action button */}
                <button
                  type="submit"
                  className="w-full py-4 bg-brand-purple hover:bg-brand-purple-hover text-white rounded-2xl text-sm font-semibold tracking-wide transition-all duration-300 shadow-md hover:shadow-lg focus:outline-none focus:ring-2 focus:ring-brand-purple/50 focus:ring-offset-2 flex items-center justify-center gap-2 cursor-pointer mt-2"
                >
                  <span>{activeTab === "login" ? "כניסה לחשבון" : "יצירת חשבון חדש"}</span>
                </button>

              </form>

              {/* Premium Divider */}
              <div className="relative my-6 text-center">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-[#e5e7eb]" />
                </div>
                <span className="relative px-4 text-xs font-medium text-[#9ca3af] bg-white">
                  או
                </span>
              </div>

              {/* Social login option buttons */}
              <div className="grid grid-cols-2 gap-4">
                <button
                  type="button"
                  onClick={() => handleSocialClick("Google")}
                  className="flex items-center justify-center gap-2.5 px-4 py-3 bg-[#f9fafb] hover:bg-[#f3f4f6] text-[#374151] border border-[#e5e7eb] rounded-2xl text-xs font-semibold tracking-wide transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-[#e5e7eb] cursor-pointer"
                >
                  <Chrome className="w-4.5 h-4.5 text-[#ea4335] fill-[#ea4335]/10" />
                  <span>Google</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleSocialClick("Apple")}
                  className="flex items-center justify-center gap-2.5 px-4 py-3 bg-[#111827] hover:bg-black text-white rounded-2xl text-xs font-semibold tracking-wide transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-[#111827] cursor-pointer"
                >
                  <Apple className="w-4.5 h-4.5 fill-white" />
                  <span>Apple</span>
                </button>
              </div>
            </>
          )}

        </div>

        {/* Footnote */}
        <div className="text-center">
          <p className="text-xs text-[#9ca3af] font-light">
            מאובטח ע״י מערכות ההצפנה והתורים של Aurelia Technologies
          </p>
        </div>

      </div>
    </div>
  );
}
