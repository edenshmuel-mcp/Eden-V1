import React from "react";
import {
  CalendarDays,
  CalendarPlus,
  CheckCircle2,
  Clock3,
  Download,
  Scissors,
  Sparkles,
  UserRound,
  WalletCards,
} from "lucide-react";
import {
  buildGoogleCalendarUrl,
  downloadAppointmentIcs,
  type CalendarBusinessDetails,
} from "../../../services/calendar";
import type { AppointmentView } from "../../../types/backend";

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
  appointment: AppointmentView | null;
  businessDetails: CalendarBusinessDetails;
}

export default function StepSuccess({
  fullName,
  phone,
  date,
  selectedTime,
  currentStylistName,
  currentServiceName,
  currentServicePrice,
  onReset,
  appointment,
  businessDetails,
}: StepSuccessProps) {
  return (
    <div className="success-screen">
      <div className="success-screen__icon">
        <div>
          <CheckCircle2 aria-hidden="true" />
        </div>
      </div>

      <div className="success-screen__copy">
        <span className="eyebrow">אישור תור</span>
        <h3>התור נקבע בהצלחה!</h3>
        <p>
          התור נשמר במערכת עבור <strong>{phone}</strong>.
          <br />
          נשמח לראותך בתאריך <span>{date.split("-").reverse().join("/")}</span>{" "}
          בשעה <span>{selectedTime}</span>.
        </p>
      </div>

      <div className="success-appointment-card">
        <span className="success-appointment-card__title">סיכום פרטי הטיפול המוזמן:</span>

        <div>
          <UserRound aria-hidden="true" />
          <span>נותן השירות:</span>
          <strong>{currentStylistName}</strong>
        </div>
        <div>
          <Scissors aria-hidden="true" />
          <span>שם השירות:</span>
          <strong>{currentServiceName}</strong>
        </div>
        <div>
          <WalletCards aria-hidden="true" />
          <span>מחיר:</span>
          <strong>{currentServicePrice}</strong>
        </div>
        <div>
          <CalendarDays aria-hidden="true" />
          <span>תאריך:</span>
          <strong>{date.split("-").reverse().join("/")}</strong>
        </div>
        <div>
          <Clock3 aria-hidden="true" />
          <span>שעה:</span>
          <strong>{selectedTime}</strong>
        </div>
        <div>
          <UserRound aria-hidden="true" />
          <span>שם הלקוח/ה:</span>
          <strong>{fullName}</strong>
        </div>
      </div>

      {appointment && (
        <div className="success-screen__actions">
          <a
            href={buildGoogleCalendarUrl(appointment, businessDetails)}
            target="_blank"
            rel="noreferrer"
            className="primary-action"
          >
            <CalendarPlus aria-hidden="true" />
            <span>הוסף ל־Google Calendar</span>
          </a>
          <button
            type="button"
            onClick={() => downloadAppointmentIcs(appointment, businessDetails)}
            className="secondary-action"
          >
            <Download aria-hidden="true" />
            <span>הורד ליומן Apple / ICS</span>
          </button>
        </div>
      )}

      <div className="success-screen__actions">
        <button onClick={onReset} className="primary-action">
          <Sparkles aria-hidden="true" />
          <span>קביעת תור נוסף</span>
        </button>
      </div>
    </div>
  );
}
