import React from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faCheck, faChevronLeft } from "@fortawesome/free-solid-svg-icons";
import { Button } from "../../../components/ui/button";
import matanPortrait from "../../../assets/salon-mockups/stylist-matan.webp";
import naorPortrait from "../../../assets/salon-mockups/stylist-naor.webp";

export interface Stylist {
  id: string;
  name: string;
  role?: string;
  avatarUrl?: string;
  description: string;
}

interface StepStaffProps {
  selectedStylist: string;
  onSelectStylist: (id: string) => void;
  onNext: () => void;
  stylistsList?: any[];
  loading?: boolean;
}

function StylistAvatar({
  name,
  avatarUrl,
  index,
}: {
  name: string;
  avatarUrl?: string;
  index: number;
}) {
  const portrait = avatarUrl || (index % 2 === 0 ? matanPortrait : naorPortrait);
  return (
    <span className="stylist-avatar" aria-hidden="true">
      <img src={portrait} alt="" width="144" height="144" loading="lazy" />
      <small>{name.slice(0, 1)}</small>
    </span>
  );
}

export default function StepStaff({
  selectedStylist,
  onSelectStylist,
  onNext,
  stylistsList,
  loading = false,
}: StepStaffProps) {
  const displayStylists = (stylistsList || []).map((staff, index) => ({
    id: staff.id,
    name: staff.name,
    role: index === 0 ? "ספר ראשי ומייסד" : "מעצב שיער בצוות",
    avatarUrl: staff.avatarUrl,
    description:
      staff.bio || "מעצב שיער מקצועי בקטלוג שירותים מותאם אישית",
  }));

  return (
    <div className="booking-step staff-step">
      <p className="step-intro">
        ברוכים הבאים למחלקת הטיפוח והשיער של{" "}
        <strong>מתן אלון</strong>. נא לבחור את נותן השירות המועדף עליך לתור הבא:
      </p>

      <div className="staff-stories" aria-hidden="true">
        {displayStylists.map((st, index) => (
          <div key={st.id} className={selectedStylist === st.id ? "is-selected" : ""}>
            <StylistAvatar name={st.name} avatarUrl={st.avatarUrl} index={index} />
            <span>{st.name}</span>
          </div>
        ))}
      </div>

      <div className="staff-selection-list">
        {loading && (
          <div className="rounded-2xl border border-gray-200 bg-gray-50 p-5 text-center text-sm text-gray-500">
            טוען את צוות המספרה...
          </div>
        )}
        {!loading && displayStylists.length === 0 && (
          <div className="rounded-2xl border border-gray-200 bg-gray-50 p-5 text-center text-sm text-gray-500">
            צוות זמין להזמנה לא נמצא כרגע.
          </div>
        )}
        {displayStylists.map((st, index) => {
          const isSelected = selectedStylist === st.id;
          return (
            <button
              key={st.id}
              type="button"
              onClick={() => onSelectStylist(st.id)}
              className={`staff-selection-card ${isSelected ? "is-selected" : ""}`}
              aria-pressed={isSelected}
            >
              <StylistAvatar name={st.name} avatarUrl={st.avatarUrl} index={index} />
              <span className="staff-selection-card__copy">
                <strong>{st.name}</strong>
                <small>{st.role}</small>
                <span>{st.description}</span>
              </span>
              <span className="selection-indicator" aria-hidden="true">
                {isSelected && <FontAwesomeIcon icon={faCheck} />}
              </span>
            </button>
          );
        })}
      </div>

      <div className="step-actions step-actions--end">
        <Button
          type="button"
          onClick={onNext}
          className="primary-action"
          disabled={loading || !selectedStylist || displayStylists.length === 0}
        >
          <span>המשך לבחירת שירות</span>
          <FontAwesomeIcon icon={faChevronLeft} aria-hidden="true" />
        </Button>
      </div>
    </div>
  );
}
