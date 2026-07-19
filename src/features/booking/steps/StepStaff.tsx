import React from "react";
import { Check, Scissors } from "lucide-react";

export interface Stylist {
  id: string;
  name: string;
  role: string;
  avatar: string;
  description: string;
}

export const stylists: Stylist[] = [
  { id: "matan", name: "מתן אלון", role: "ספר ראשי ומייסד", avatar: "✂️", description: "מומחה לתספורות מעוצבות, דירוגים מדויקים ועיצוב זקן" },
  { id: "naor", name: "נאור עזרן", role: "מומחה צבע ועיצוב", avatar: "🎨", description: "מומחה קולוריסט בינלאומי, בליאז׳ וטיפולי שיקום וברק" },
];

interface StepStaffProps {
  selectedStylist: string;
  onSelectStylist: (id: string) => void;
  onNext: () => void;
  stylistsList?: any[];
}

export default function StepStaff({ selectedStylist, onSelectStylist, onNext, stylistsList }: StepStaffProps) {
  const displayStylists = stylistsList && stylistsList.length > 0 
    ? stylistsList.filter(s => s.role !== "SUPER_ADMIN").map(s => ({
        id: s.id,
        name: s.name,
        role: s.role === "admin" ? "ספר ראשי ומייסד" : "מעצב שיער בצוות",
        avatar: s.id === "matan" ? "✂️" : s.id === "naor" ? "🎨" : "💇‍♂️",
        description: s.id === "matan" 
          ? "מומחה לתספורות מעוצבות, דירוגים מדויקים ועיצוב זקן"
          : s.id === "naor"
          ? "מומחה קולוריסט בינלאומי, בליאז׳ וטיפולי שיקום וברק"
          : "מעצב שיער מקצועי בקטלוג שירותים מותאם אישית"
      }))
    : stylists.filter(s => s.role !== "SUPER_ADMIN");

  return (
    <div className="space-y-6">
      <p className="text-sm text-gray-500 leading-relaxed text-right">
        ברוכים הבאים למחלקת הטיפוח והשיער של <strong className="text-gray-800">מתן אלון</strong>. נא לבחור את נותן השירות המועדף עליך לתור הבא:
      </p>
      
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {displayStylists.map((st) => {
          const isSelected = selectedStylist === st.id;
          return (
            <button
              key={st.id}
              type="button"
              onClick={() => onSelectStylist(st.id)}
              className={`p-6 rounded-2xl border text-right transition-all duration-300 relative group flex flex-col justify-between h-[170px] cursor-pointer ${
                isSelected
                  ? "border-brand-purple bg-brand-purple/5 ring-1 ring-brand-purple shadow-xs"
                  : "border-gray-200 bg-[#f9fafb] hover:bg-white hover:border-brand-purple/35 hover:shadow-xs"
              }`}
            >
              <div className="flex items-start justify-between w-full">
                <div className="flex items-center gap-3">
                  <span className="text-3xl p-2 bg-white rounded-xl shadow-xs border border-gray-100">{st.avatar}</span>
                  <div>
                    <h3 className="font-bold text-gray-900 group-hover:text-brand-purple transition-colors text-sm sm:text-base">{st.name}</h3>
                    <p className="text-xs text-brand-purple font-semibold mt-0.5">{st.role}</p>
                  </div>
                </div>
                
                <div className={`w-5 h-5 rounded-full border flex items-center justify-center transition-all ${
                  isSelected ? "bg-brand-purple border-brand-purple text-white" : "border-gray-300"
                }`}>
                  {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                </div>
              </div>

              <p className="text-xs text-gray-500 leading-relaxed mt-2 font-light">
                {st.description}
              </p>
            </button>
          );
        })}
      </div>

      <div className="pt-4 flex justify-end">
        <button
          onClick={onNext}
          className="px-6 py-3.5 bg-brand-purple hover:bg-brand-purple-hover text-white rounded-xl text-xs font-bold transition-all duration-300 flex items-center gap-1 shadow-md hover:shadow-lg cursor-pointer ml-auto"
        >
          <span>המשך לבחירת שירות</span>
          <ChevronLeftIcon className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}

// Small helper inside module to bypass direct missing import bugs
function ChevronLeftIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <path d="m15 18-6-6 6-6"/>
    </svg>
  );
}
