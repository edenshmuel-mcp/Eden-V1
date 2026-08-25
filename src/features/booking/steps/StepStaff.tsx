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
  description?: string;
}

const legacyStaffPortraits: Record<string, string> = {
  "33333333-3333-4333-8333-333333333333": matanPortrait,
  "44444444-4444-4444-8444-444444444444": naorPortrait,
};

interface StepStaffProps {
  selectedStylist: string;
  onSelectStylist: (id: string) => void;
  onNext: () => void;
  stylistsList?: any[];
  loading?: boolean;
}

function StylistAvatar({
  id,
  name,
  avatarUrl,
}: {
  id: string;
  name: string;
  avatarUrl?: string;
}) {
  const portrait = avatarUrl || legacyStaffPortraits[id];
  const initials = name
    .trim()
    .split(/\s+/u)
    .slice(0, 2)
    .map((part) => part.slice(0, 1))
    .join("") || "?";

  return (
    <span className="stylist-avatar" aria-hidden="true">
      {portrait ? (
        <>
          <img src={portrait} alt="" width="144" height="144" loading="lazy" />
          <small>{name.slice(0, 1)}</small>
        </>
      ) : (
        <span className="stylist-avatar__initials">{initials}</span>
      )}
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
    description: staff.bio?.trim() || undefined,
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
            <StylistAvatar id={st.id} name={st.name} avatarUrl={st.avatarUrl} />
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
              <StylistAvatar id={st.id} name={st.name} avatarUrl={st.avatarUrl} />
              <span className="staff-selection-card__copy">
                <strong>{st.name}</strong>
                <small>{st.role}</small>
                {st.description && <span>{st.description}</span>}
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
