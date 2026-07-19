import React from "react";
import { Phone, CalendarCheck2, Send, AlertCircle, ChevronRight } from "lucide-react";

interface StepDetailsProps {
  fullName: string;
  setFullName: (name: string) => void;
  phone: string;
  setPhone: (phone: string) => void;
  onSubmit: (e: React.FormEvent) => void;
  onPrev: () => void;
  loading: boolean;
  bookingStatus: "idle" | "error";
  errorMessage: string;
  currentStylistName: string;
  currentServiceName: string;
  currentServicePrice: string;
  date: string;
  selectedTime: string;
  isWaitlisted: boolean;
}

export default function StepDetails({
  fullName,
  setFullName,
  phone,
  setPhone,
  onSubmit,
  onPrev,
  loading,
  bookingStatus,
  errorMessage,
  currentStylistName,
  currentServiceName,
  currentServicePrice,
  date,
  selectedTime,
  isWaitlisted
}: StepDetailsProps) {
  return (
    <div className="space-y-6 text-right">
      <p className="text-sm text-gray-500">
        הגעת לשלב האחרון! נא להזין את פרטי הקשר הבאים כדי שנאשר את התור ב-WhatsApp:
      </p>

      {/* Appointment Summary Review Box */}
      <div className="bg-[#FAF9F6] border border-brand-purple/15 rounded-2xl p-5 space-y-4">
        <div className="flex flex-row items-center gap-2 pb-3 border-b border-gray-200/60">
          <CalendarCheck2 className="w-5 h-5 text-brand-purple" />
          <span className="font-bold text-xs text-gray-800 uppercase tracking-wide">סיכום התור המבוקש שלך</span>
        </div>
        
        <div className="grid grid-cols-2 gap-4 text-xs">
          <div className="space-y-1">
            <span className="text-gray-400 block text-[10px]">נותן השירות:</span>
            <span className="font-bold text-gray-800">{currentStylistName}</span>
          </div>
          <div className="space-y-1">
            <span className="text-gray-400 block text-[10px]">השירות המבוקש:</span>
            <span className="font-bold text-gray-800">{currentServiceName}</span>
          </div>
          <div className="space-y-1">
            <span className="text-gray-400 block text-[10px]">תאריך:</span>
            <span className="font-bold text-gray-800">{date.split('-').reverse().join('/')}</span>
          </div>
          <div className="space-y-1">
            <span className="text-gray-400 block text-[10px]">שעה מבוקשת:</span>
            <span className="font-bold text-brand-purple flex items-center gap-1 justify-end">
              {isWaitlisted && <span className="text-[9px] bg-amber-100 text-amber-800 px-1.5 py-0.5 rounded leading-none">המתנה</span>}
              <span>{selectedTime}</span>
            </span>
          </div>
        </div>
      </div>

      <form onSubmit={onSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <label className="text-xs font-bold text-gray-750 block mr-1">
            שם מלא של הלקוח/ה
          </label>
          <input
            type="text"
            required
            placeholder="ישראל ישראלי"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="w-full px-4 py-3.5 bg-[#f9fafb] border border-[#e5e7eb] focus:border-brand-purple focus:bg-white rounded-xl text-sm outline-none transition-all duration-200 text-right font-medium"
          />
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-bold text-gray-750 block mr-1 flex items-center gap-1.5 justify-end">
            <span>מספר טלפון לווטסאפ:</span>
            <Phone className="w-4 h-4 text-brand-purple" />
          </label>
          <input
            type="tel"
            required
            placeholder="052-1234567"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="w-full px-4 py-3.5 bg-[#f9fafb] border border-[#e5e7eb] focus:border-brand-purple focus:bg-white rounded-xl text-sm outline-none transition-all duration-200 text-right font-medium"
          />
          <p className="text-[10px] text-gray-400 mr-1 font-light">
            * בסיום הלחיצה יישלח אישור אוטומטי מיידי למספר זה.
          </p>
        </div>

        {/* Error Notification Block */}
        {bookingStatus === "error" && (
          <div className="p-4 bg-rose-50 border border-rose-100 rounded-xl flex flex-row items-start gap-3 text-rose-800 text-xs text-right">
            <AlertCircle className="w-5 h-5 shrink-0 text-rose-500 mt-0.5" />
            <div className="text-right">
              <p className="font-bold">שגיאה בתהליך אישור התור</p>
              <p className="font-light mt-0.5">{errorMessage}</p>
            </div>
          </div>
        )}

        {/* Action Controls */}
        <div className="pt-4 flex justify-between items-center">
          <button
            type="button"
            onClick={onPrev}
            disabled={loading}
            className="px-5 py-3 hover:bg-gray-100 text-gray-600 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all duration-200 disabled:opacity-50 cursor-pointer"
          >
            <ChevronRight className="w-3.5 h-3.5" />
            <span>תאריך ושעה</span>
          </button>

          <button
            type="submit"
            disabled={loading}
            className={`px-6 py-4 rounded-xl text-xs font-bold transition-all duration-300 flex items-center gap-1.5 shadow-md cursor-pointer ${
              loading 
                ? "bg-gray-200 text-gray-400 cursor-not-allowed shadow-none" 
                : "bg-brand-purple hover:bg-brand-purple-hover text-white"
            }`}
          >
            {loading ? (
              <>
                <div className="w-4 h-4 border-2 border-brand-purple border-t-transparent rounded-full animate-spin" />
                <span>שולח הודעה ומאשר...</span>
              </>
            ) : (
              <>
                <Send className="w-4 h-4" />
                <span>אשר תור ושלח WhatsApp</span>
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
