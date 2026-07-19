import React from "react";
import { ChevronRight, ChevronLeft, User, UserCheck } from "lucide-react";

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
    <div className="space-y-6 text-right">
      <p className="text-sm text-gray-500 leading-relaxed">
        על מנת שנוכל להראות לך את הטיפולים והמחירים המתאימים, נא לבחור קטגוריה:
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {/* Male card */}
        {showMale && (
          <button
            type="button"
            onClick={() => onSelectGender("male")}
            className={`p-6 rounded-2xl border text-right transition-all duration-300 relative group flex items-center gap-4 h-[120px] cursor-pointer ${
              selectedGender === "male"
                ? "border-brand-purple bg-brand-purple/5 ring-1 ring-brand-purple"
                : "border-gray-200 bg-[#f9fafb] hover:bg-white hover:border-brand-purple/35 hover:shadow-xs"
            }`}
          >
            <div className={`p-4 rounded-xl transition-colors ${selectedGender === "male" ? "bg-brand-purple text-white" : "bg-gray-100 text-gray-500"}`}>
              <User className="w-6 h-6 stroke-[2]" />
            </div>
            <div>
              <h3 className="font-bold text-gray-900 text-base">גברים / ילדים</h3>
              <p className="text-xs text-gray-500 mt-0.5">תספורות קלאסיות ומודרניות, סידור זקן וטיפולי שיער</p>
            </div>
          </button>
        )}

        {/* Female card */}
        {showFemale && (
          <button
            type="button"
            onClick={() => onSelectGender("female")}
            className={`p-6 rounded-2xl border text-right transition-all duration-300 relative group flex items-center gap-4 h-[120px] cursor-pointer ${
              selectedGender === "female"
                ? "border-brand-purple bg-brand-purple/5 ring-1 ring-brand-purple"
                : "border-gray-200 bg-[#f9fafb] hover:bg-white hover:border-brand-purple/35 hover:shadow-xs"
            }`}
          >
            <div className={`p-4 rounded-xl transition-colors ${selectedGender === "female" ? "bg-brand-purple text-white" : "bg-gray-100 text-gray-400"}`}>
              <UserCheck className="w-6 h-6 stroke-[2]" />
            </div>
            <div>
              <h3 className="font-bold text-gray-900 text-base">נשים / מתולתלות</h3>
              <p className="text-xs text-gray-500 mt-0.5">עיצוב שיער, תספורות ייעודיות, פן, צבעים וטיפולי שיקום מעמיקים</p>
            </div>
          </button>
        )}
      </div>

      {/* Navigation triggers */}
      <div className="pt-4 flex justify-between items-center">
        <button
          type="button"
          onClick={onPrev}
          className="px-5 py-3 hover:bg-gray-100 text-gray-650 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all duration-200 cursor-pointer"
        >
          <ChevronRight className="w-4 h-4" />
          <span>בחזרה לספר</span>
        </button>

        <button
          disabled={!selectedGender}
          onClick={onNext}
          className={`px-6 py-3.5 rounded-xl text-xs font-bold transition-all duration-300 flex items-center gap-1 shadow-md cursor-pointer ${
            selectedGender
              ? "bg-brand-purple hover:bg-brand-purple-hover text-white"
              : "bg-gray-100 text-gray-400 cursor-not-allowed shadow-none"
          }`}
        >
          <ChevronLeft className="w-4 h-4" />
          <span>המשך לבחירת שירות</span>
        </button>
      </div>
    </div>
  );
}
