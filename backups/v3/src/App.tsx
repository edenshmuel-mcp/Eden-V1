import React, { useState } from "react";
import AuthPage from "./features/auth/AuthPage";
import BookingWizard from "./features/booking/BookingWizard";
import Dashboard from "./pages/admin/Dashboard";
import { Scissors, PhoneCall, Sparkles, LogOut, Calendar, ShieldCheck, Heart } from "lucide-react";

interface UserInfo {
  email: string;
  name?: string;
  role?: "admin" | "staff" | "customer" | "SUPER_ADMIN";
}

export default function App() {
  const [user, setUser] = useState<UserInfo | null>(null);
  const [isAdminView, setIsAdminView] = useState<boolean>(false);

  const handleAuthSuccess = (email: string, name?: string, role?: "admin" | "staff" | "customer" | "SUPER_ADMIN") => {
    setUser({ email, name, role });
    if (role === "admin" || role === "staff" || role === "SUPER_ADMIN") {
      setIsAdminView(true);
    } else {
      setIsAdminView(false);
    }
  };

  const handleLogout = () => {
    setUser(null);
    setIsAdminView(false);
  };

  return (
    <div className="min-h-screen bg-[#FAF9F6] flex flex-col font-sans selection:bg-brand-purple/10 text-[#1f2937] text-right" dir="rtl">
      
      {/* Header עליון נקי */}
      <header className="h-20 border-b border-[#e5e7eb]/80 bg-white/80 backdrop-blur-md sticky top-0 z-50 px-4 sm:px-12 flex justify-between items-center">
        
        {/* צד ימין: מספריים צמודות לטקסט "מאסטר-תור" */}
        <div className="flex items-center gap-3">
          <div className="p-2 bg-brand-purple/10 text-brand-purple rounded-xl flex items-center justify-center">
            <Scissors className="w-5 h-5 stroke-[1.75]" />
          </div>
          <span className="text-xl font-bold text-[#1f2937] tracking-tight">
            מאסטר-תור <span className="text-xs font-normal text-gray-400 mr-1">— מתן אלון</span>
          </span>
        </div>

        {/* צד שמאל / מרכז: כפתור החלפת תצוגה מהירה לתצוגת אדמין/לקוח */}
        {user && (
          <div className="flex bg-gray-100 p-1 rounded-xl gap-1" dir="rtl">
            <button
              onClick={() => setIsAdminView(false)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all duration-200 cursor-pointer ${
                !isAdminView 
                  ? "bg-white text-brand-purple shadow-xs" 
                  : "text-gray-500 hover:text-gray-900"
              }`}
            >
              לקוח 💇‍♂️
            </button>
            <button
              onClick={() => setIsAdminView(true)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all duration-200 cursor-pointer flex items-center gap-1 ${
                isAdminView 
                  ? "bg-brand-purple text-white shadow-xs" 
                  : "text-gray-500 hover:text-gray-900"
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>אדמין 🔧</span>
            </button>
          </div>
        )}

        {/* צד שמאל: ניווט תומך ואלגנטי למגע פרימיום */}
        <div className="flex items-center gap-4 sm:gap-6">
          <a
            href="tel:*1234"
            className="hidden md:flex items-center gap-1.5 text-xs font-medium text-[#4b5563] hover:text-brand-purple transition-all duration-200"
          >
            <PhoneCall className="w-3.5 h-3.5" />
            <span>תמיכה טלפונית</span>
          </a>
          <div className="h-4 w-[1px] bg-[#e5e7eb] hidden md:block"></div>
          
          {user ? (
            <div className="flex items-center gap-4">
              <span className="text-xs text-gray-500 font-medium hidden sm:inline">שלום, <strong className="text-gray-800">{user.name || user.email}</strong></span>
              <button 
                onClick={handleLogout}
                className="p-2 hover:bg-rose-50 text-rose-500 hover:text-rose-600 rounded-xl transition-all duration-300 cursor-pointer flex items-center gap-1 text-xs font-semibold"
                title="התנתקות"
              >
                <LogOut className="w-4 h-4" />
                <span className="hidden sm:inline">התנתק</span>
              </button>
            </div>
          ) : (
            <button 
              onClick={() => handleAuthSuccess("matan@alon.salon", "מתן אלון (מנהל)", "admin")} 
              className="px-4 py-2 hover:bg-brand-purple/5 text-brand-purple border border-brand-purple/20 rounded-xl text-xs font-semibold transition-all duration-300 cursor-pointer flex items-center gap-1.5"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>כניסת מנהל מהירה</span>
            </button>
          )}
        </div>

      </header>

      {/* מסך מרכזי */}
      <main className="flex-1 flex flex-col py-8">
        {user ? (
          isAdminView ? (
            <Dashboard userEmail={user.email} userRole={user.role} />
          ) : (
            <div className="space-y-4">
              <div className="text-right px-4 sm:px-12 space-y-2 mb-4">
                <div className="inline-flex items-center justify-center p-3 bg-brand-purple/10 text-brand-purple rounded-full">
                  <Calendar className="w-6 h-6 stroke-[2]" />
                </div>
                <h1 className="text-3xl font-extrabold text-[#1f2937]">היי {user.name || "אורח"} 🌟</h1>
                <p className="text-sm text-gray-500 leading-relaxed">
                  זמן לקפה ועיצוב השיער שלך
                </p>
              </div>
              <BookingWizard onBackToAuth={handleLogout} userEmail={user.email} />
            </div>
          )
        ) : (
          <AuthPage onAuthSuccess={handleAuthSuccess} />
        )}
      </main>

      {/* Footer מינימליסטי */}
      <footer className="py-6 border-t border-[#e5e7eb]/60 bg-white/40 text-center px-4">
        <div className="max-w-md mx-auto flex justify-center gap-6 text-xs text-[#9ca3af] font-light">
          <span className="hover:text-brand-purple cursor-pointer transition-colors">תנאי שימוש</span>
          <span>•</span>
          <span className="hover:text-brand-purple cursor-pointer transition-colors">מדיניות פרטיות</span>
          <span>•</span>
          <span className="hover:text-brand-purple cursor-pointer transition-colors">צור קשר</span>
        </div>
      </footer>

    </div>
  );
}


