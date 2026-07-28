import React from "react";
import { CheckCircle2, Sparkles } from "lucide-react";

interface StepSuccessProps {
  fullName: string;
  phone: string;
  date: string;
  selectedTime: string;
  isWaitlisted: boolean;
  currentStylistName: string;
  currentServiceName: string;
  currentServicePrice: string;
  onReset: () => void;
}

export default function StepSuccess({
  fullName,
  phone,
  date,
  selectedTime,
  isWaitlisted,
  currentStylistName,
  currentServiceName,
  currentServicePrice,
  onReset
}: StepSuccessProps) {
  return (
    <div className="text-right py-10 space-y-6">
      {/* V Check Circle Icon on the right side */}
      <div className="flex justify-start">
        <div className="inline-flex items-center justify-center p-4 bg-emerald-50 text-emerald-500 rounded-full animate-scale-in">
          <CheckCircle2 className="w-16 h-16 stroke-[1.5]" />
        </div>
      </div>

      {/* Hero Affirmation Messaging */}
      <div className="space-y-2 text-right">
        <h3 className="text-2xl font-black text-gray-950 text-right">התור נקבע בהצלחה!</h3>
        <p className="text-xs sm:text-sm text-gray-500 leading-relaxed text-right">
          הודעת אישור נשלחה כעת ל-WhatsApp של <strong className="text-gray-800">{phone}</strong>.
          <br />נשמח לראותך בתאריך <span className="font-semibold text-brand-purple">{date.split('-').reverse().join('/')}</span> בשעה <span className="font-semibold text-brand-purple">{selectedTime}</span>.
        </p>
      </div>

      {/* Styled Summary Card Box */}
      <div className="bg-[#f9fafb] p-5 rounded-2xl border border-gray-100 text-right text-xs space-y-3.5 shadow-2xs">
        
        <span className="font-bold text-gray-700 block text-xs border-b border-gray-200/50 pb-2 text-right">
          סיכום פרטי הטיפול המוזמן:
        </span>
        
        <div className="flex flex-row justify-between items-center text-gray-500">
          <span>נותן השירות (ספר):</span>
          <span className="font-semibold text-gray-800">{currentStylistName}</span>
        </div>

        <div className="flex flex-row justify-between items-center text-gray-500">
          <span>שם הטיפול והשירות:</span>
          <span className="font-semibold text-gray-800">{currentServiceName}</span>
        </div>

        <div className="flex flex-row justify-between items-center text-gray-500">
          <span>מחיר משוער:</span>
          <span className="font-bold text-brand-purple">{currentServicePrice}</span>
        </div>

        <div className="flex flex-row justify-between items-center text-gray-500">
          <span>שם הלקוח/ה:</span>
          <span className="font-semibold text-gray-800">{fullName}</span>
        </div>

        {isWaitlisted && (
          <div className="bg-amber-50 text-amber-850 p-2.5 rounded-lg border border-amber-200/60 text-[10px] text-right font-medium">
            ⚠️ שימו לב: הטיפול נרשם ברשימת המתנה. נודיעך במידה והשעה תתפנה!
          </div>
        )}

      </div>

      {/* Start New Appointment Action */}
      <div className="pt-2 flex justify-start">
        <button
          onClick={onReset}
          className="px-6 py-3.5 bg-brand-purple hover:bg-brand-purple-hover text-white rounded-xl text-xs font-bold transition-all duration-300 shadow-md cursor-pointer inline-flex items-center gap-1.5"
        >
          <Sparkles className="w-4 h-4 animate-pulse" />
          <span>קביעת תור נוסף</span>
        </button>
      </div>
    </div>
  );
}
