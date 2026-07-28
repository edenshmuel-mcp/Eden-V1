import React from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faCheck,
  faChevronLeft,
  faChevronRight,
} from "@fortawesome/free-solid-svg-icons";
import { Button } from "../../../components/ui/button";
import malePortrait from "../../../assets/salon-mockups/stylist-matan.webp";
import curlyHairPortrait from "../../../assets/salon-mockups/hair-curly.webp";

interface StepGenderProps {
  selectedGender: "male" | "female" | "";
  onSelectGender: (gender: "male" | "female") => void;
  onNext: () => void;
  onPrev: () => void;
  availableCategories?: {
    male: boolean;
    female: boolean;
    combined: boolean;
  };
}

export default function StepGender({ selectedGender, onSelectGender, onNext, onPrev, availableCategories }: StepGenderProps) {
  const showMale = availableCategories ? availableCategories.male !== false : true;
  const showFemale = availableCategories ? availableCategories.female !== false : true;

  return (
    <div className="booking-step gender-step">
      <p className="step-intro">
        על מנת שנוכל להראות לך את הטיפולים והמחירים המתאימים, נא לבחור קטגוריה:
      </p>

      <div className="option-card-grid">
        {/* Male card */}
        {showMale && (
          <button
            type="button"
            onClick={() => onSelectGender("male")}
            className={`category-selection-card ${selectedGender === "male" ? "is-selected" : ""}`}
            aria-pressed={selectedGender === "male"}
          >
            <span className="category-selection-card__media">
              <img src={malePortrait} alt="" width="720" height="720" loading="lazy" />
            </span>
            <div className="category-selection-card__copy">
              <h3>גברים / ילדים</h3>
              <p>תספורות קלאסיות ומודרניות, סידור זקן וטיפולי שיער</p>
            </div>
            <span className="selection-indicator" aria-hidden="true">
              {selectedGender === "male" && <FontAwesomeIcon icon={faCheck} />}
            </span>
          </button>
        )}

        {/* Female card */}
        {showFemale && (
          <button
            type="button"
            onClick={() => onSelectGender("female")}
            className={`category-selection-card ${selectedGender === "female" ? "is-selected" : ""}`}
            aria-pressed={selectedGender === "female"}
          >
            <span className="category-selection-card__media">
              <img src={curlyHairPortrait} alt="" width="720" height="720" loading="lazy" />
            </span>
            <div className="category-selection-card__copy">
              <h3>נשים / מתולתלות</h3>
              <p>עיצוב שיער, תספורות ייעודיות, פן, צבעים וטיפולי שיקום מעמיקים</p>
            </div>
            <span className="selection-indicator" aria-hidden="true">
              {selectedGender === "female" && <FontAwesomeIcon icon={faCheck} />}
            </span>
          </button>
        )}
      </div>

      {/* Navigation triggers */}
      <div className="step-actions">
        <Button
          type="button"
          onClick={onPrev}
          variant="outline"
          className="secondary-action"
        >
          <FontAwesomeIcon icon={faChevronRight} aria-hidden="true" />
          <span>בחזרה לספר</span>
        </Button>

        <Button
          disabled={!selectedGender}
          onClick={onNext}
          className="primary-action"
        >
          <FontAwesomeIcon icon={faChevronLeft} aria-hidden="true" />
          <span>המשך לבחירת שירות</span>
        </Button>
      </div>
    </div>
  );
}
