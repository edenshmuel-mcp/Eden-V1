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
  const whatsAppNotificationsEnabled =
    import.meta.env.VITE_ENABLE_WHATSAPP_NOTIFICATIONS === "true";

  return (
    <div className="booking-step details-step">
      <p className="step-intro">
        הגעת לשלב האחרון! נא להזין את פרטי הקשר כדי לשמור את התור במערכת:
      </p>

      {/* Appointment Summary Review Box */}
      <div className="booking-summary-card">
        <div className="booking-summary-card__title">
          <CalendarCheck2 aria-hidden="true" />
          <span>סיכום התור המבוקש שלך</span>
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
              <span>{selectedTime}</span>
            </span>
          </div>
        </div>
      </div>

      <form onSubmit={onSubmit} className="booking-details-form">
        <div className="space-y-1.5">
          <label htmlFor="customer-full-name" className="field-label">
            שם מלא של הלקוח/ה
          </label>
          <input
            id="customer-full-name"
            type="text"
            required
            placeholder="ישראל ישראלי"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="form-input"
            autoComplete="name"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="customer-phone" className="field-label">
            <span>מספר טלפון לווטסאפ:</span>
            <Phone aria-hidden="true" />
          </label>
          <input
            id="customer-phone"
            type="tel"
            required
            placeholder="052-1234567"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="form-input"
            inputMode="tel"
            autoComplete="tel"
          />
          <p className="text-[10px] text-gray-400 mr-1 font-light">
            {whatsAppNotificationsEnabled
              ? "* בסיום הלחיצה יישלח אישור אוטומטי מיידי למספר זה."
              : "* המספר ישמש את המספרה ליצירת קשר בנוגע לתור."}
          </p>
        </div>

        {/* Error Notification Block */}
        {bookingStatus === "error" && (
          <div className="form-error" role="alert">
            <AlertCircle className="w-5 h-5 shrink-0 text-rose-500 mt-0.5" />
            <div className="text-right">
              <p className="font-bold">שגיאה בתהליך אישור התור</p>
              <p className="font-light mt-0.5">{errorMessage}</p>
            </div>
          </div>
        )}

        {/* Action Controls */}
        <div className="step-actions">
          <button
            type="button"
            onClick={onPrev}
            disabled={loading}
            className="secondary-action"
          >
            <ChevronRight className="w-3.5 h-3.5" />
            <span>תאריך ושעה</span>
          </button>

          <button
            type="submit"
            disabled={loading}
            className="primary-action"
          >
            {loading ? (
              <>
                <div className="w-4 h-4 border-2 border-brand-purple border-t-transparent rounded-full animate-spin" />
                <span>
                  {whatsAppNotificationsEnabled
                    ? "שולח הודעה ומאשר..."
                    : "שומר ומאשר..."}
                </span>
              </>
            ) : (
              <>
                <Send className="w-4 h-4" />
                <span>אשר ושמור את התור</span>
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
