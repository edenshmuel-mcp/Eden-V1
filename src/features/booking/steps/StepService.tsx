import React, { useState, useEffect } from "react";
import { Clock3, Sparkles, ChevronRight, ChevronLeft, Check, Scissors, Brush, Wind, HeartPulse } from "lucide-react";

// Types
export interface ServiceSelection {
  id: string;
  name: string;
  price: string;
  duration: string;
}

interface StepServiceProps {
  gender: "male" | "female" | "";
  selectedServiceId: string;
  onSelectService: (service: ServiceSelection) => void;
  // Specific states for women custom wizard
  femaleServiceType: string;
  onSelectFemaleServiceType: (type: string) => void;
  femaleHairType: "straight" | "curly" | "";
  onSelectFemaleHairType: (type: "straight" | "curly") => void;
  femaleHairLength: "short" | "medium" | "long" | "";
  onSelectFemaleHairLength: (length: "short" | "medium" | "long") => void;

  onNext: () => void;
  onPrev: () => void;
  selectedStylistName: string;
  selectedStylist?: string;
}

const iconMap: Record<string, any> = {
  ft1: Scissors,
  ft2: Brush,
  ft3: Wind,
  ft4: HeartPulse,
};

const getIcon = (id: string) => {
  return iconMap[id] || Scissors;
};

export default function StepService({
  gender,
  selectedServiceId,
  onSelectService,
  femaleServiceType,
  onSelectFemaleServiceType,
  femaleHairType,
  onSelectFemaleHairType,
  femaleHairLength,
  onSelectFemaleHairLength,
  onNext,
  onPrev,
  selectedStylistName,
  selectedStylist
}: StepServiceProps) {

  const [maleServices, setMaleServices] = useState<any[]>([
    { id: "m1", name: "תספורת מבוגר", duration: "30 דק׳", price: "₪100" },
    { id: "m2", name: "תספורת ילד", duration: "25 דק׳", price: "₪80" },
  ]);

  const [femaleServiceTypesList, setFemaleServiceTypesList] = useState<any[]>([
    { id: "ft1", name: "תספורת ועיצוב קצוות", priceBase: 180, durationBase: 50, desc: "חפיפה מפנקת, מסכה טיפולית, תספורת ועיצוב קצוות" },
    { id: "ft2", name: "צבע או גוונים מעוצבים", priceBase: 250, durationBase: 90, desc: "צביעת שורש, הבזקי אור, בליאג' בהתאמה אישית" },
    { id: "ft3", name: "פן פרימיום ועיצוב מלא", priceBase: 100, durationBase: 40, desc: "חפיפה איכותית, ייבוש מקצועי ופן חלק או מוברש" },
    { id: "ft4", name: "טיפול שיקום והזנה עמוקה", priceBase: 220, durationBase: 65, desc: "שיקום סיב השערה באמפולות לחויות וסגירת קצוות" },
  ]);

  useEffect(() => {
    const stylistId = selectedStylist || "matan";

    // Check local storage master override first
    const localOverride = localStorage.getItem('app_master_services');
    if (localOverride) {
      try {
        const parsed = JSON.parse(localOverride);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const first = parsed[0];
          if (first.priceBase !== undefined || first.durationBase !== undefined) {
            setFemaleServiceTypesList(parsed);
          } else {
            setMaleServices(parsed);
          }
        }
      } catch (e) {
        console.error("Failed to parse localStorage app_master_services", e);
      }
    }

    fetch(`/api/services?staffId=${stylistId}`)
      .then((res) => res.json())
      .then((data) => {
        if (data.maleServices) setMaleServices(data.maleServices);
        if (data.femaleServiceTypesList) setFemaleServiceTypesList(data.femaleServiceTypesList);
      })
      .catch((err) => console.error("Error fetching services in wizard:", err));
  }, [selectedStylist]);

  // Auto calculate and propagate service details for women when they select all 3 parameters
  useEffect(() => {
    if (gender === "female" && femaleServiceType && femaleHairType && femaleHairLength) {
      const selectedTypeObj = femaleServiceTypesList.find((f) => f.id === femaleServiceType);
      if (selectedTypeObj) {
        let finalPrice = selectedTypeObj.priceBase;
        let finalDuration = selectedTypeObj.durationBase;

        // Custom weight changes based on length
        if (femaleHairLength === "medium") {
          finalPrice += 30;
          finalDuration += 15;
        } else if (femaleHairLength === "long") {
          finalPrice += 60;
          finalDuration += 30;
        }

        const hairTypeLabel = femaleHairType === "straight" ? "חלק" : "מתולתל";
        const hairLengthLabel = 
          femaleHairLength === "short" ? "קצר" : 
          femaleHairLength === "medium" ? "עד הכתפיים" : "ארוך";

        const generatedName = `${selectedTypeObj.name} (${hairTypeLabel}, שיער ${hairLengthLabel})`;
        
        onSelectService({
          id: selectedTypeObj.id,
          name: generatedName,
          price: `₪${finalPrice}`,
          duration: `${finalDuration} דק׳`
        });
      }
    }
  }, [gender, femaleServiceType, femaleHairType, femaleHairLength, femaleServiceTypesList]);

  const canContinue = () => {
    if (gender === "male") {
      return !!selectedServiceId;
    }
    return !!femaleServiceType && !!femaleHairType && !!femaleHairLength;
  };

  return (
    <div className="space-y-6 text-right">
      
      {/* 1. MALE SERVICE CHOICE PANEL */}
      {gender === "male" && (
        <div className="space-y-4">
          <p className="text-sm text-gray-500">
            נא לבחור שירות תספורת מתאים אצל המאסטר <strong>{selectedStylistName}</strong>:
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {maleServices.map((srv) => {
              const isSelected = selectedServiceId === srv.id;
              return (
                <button
                  key={srv.id}
                  type="button"
                  onClick={() => onSelectService(srv)}
                  className={`p-5 rounded-2xl border text-right transition-all duration-300 relative flex flex-col justify-between h-[120px] cursor-pointer group ${
                    isSelected
                      ? "border-brand-purple bg-brand-purple/5 ring-1 ring-brand-purple"
                      : "border-gray-200 bg-[#f9fafb] hover:bg-white hover:border-brand-purple/35 hover:shadow-xs"
                  }`}
                >
                  <div className="flex justify-between items-start w-full gap-2">
                    <h3 className="font-bold text-gray-900 group-hover:text-brand-purple transition-colors text-sm sm:text-base">{srv.name}</h3>
                    <span className="font-bold text-[#1f2937] text-base shrink-0">{srv.price}</span>
                  </div>

                  <div className="flex justify-between items-center w-full">
                    <div className="flex items-center gap-1.5 text-xs text-gray-400 font-mono">
                      <Clock3 className="w-3.5 h-3.5" />
                      <span>{srv.duration}</span>
                    </div>

                    <div className={`w-5 h-5 rounded-full border flex items-center justify-center transition-all ${
                      isSelected ? "bg-brand-purple border-brand-purple text-white" : "border-gray-300"
                    }`}>
                      {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* 2. FEMALE SERVICE COMPLEX FORM PANEL */}
      {gender === "female" && (
        <div className="space-y-6">
          <div className="bg-brand-purple/5 border border-brand-purple/10 rounded-2xl p-4 flex items-center gap-2.5 text-brand-purple font-medium text-xs justify-end">
            <span>לבניית חוויה סלונית מותאמת אישית אצל <strong>{selectedStylistName}</strong></span>
            <Sparkles className="w-4 h-4" />
          </div>

          {/* Section A: Type of Service */}
          <div className="space-y-3">
            <h3 className="text-xs font-extrabold text-gray-750 tracking-wider text-right">א. בחרי את סוג השירות המבוקש:</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {femaleServiceTypesList.map((typeObj) => {
                const IconComp = getIcon(typeObj.id);
                const isSelected = femaleServiceType === typeObj.id;
                return (
                  <button
                    key={typeObj.id}
                    type="button"
                    onClick={() => onSelectFemaleServiceType(typeObj.id)}
                    className={`p-4 rounded-xl border text-right transition-all duration-200 flex flex-col justify-between h-[110px] cursor-pointer group ${
                      isSelected
                        ? "border-brand-purple bg-brand-purple/5 ring-1 ring-brand-purple"
                        : "border-gray-200 bg-[#f9fafb] hover:bg-white hover:border-brand-purple/20"
                    }`}
                  >
                    <div className="flex justify-between items-start w-full">
                      <div className="flex items-center gap-2">
                        <span className={`p-1.5 rounded-lg ${isSelected ? "bg-brand-purple text-white" : "bg-white text-gray-500 border border-gray-100"}`}>
                          <IconComp className="w-4 h-4" />
                        </span>
                        <h4 className="font-bold text-gray-900 group-hover:text-brand-purple text-xs sm:text-sm">{typeObj.name}</h4>
                      </div>
                      <span className="font-bold text-gray-800 text-xs sm:text-sm">החל מ-₪{typeObj.priceBase}</span>
                    </div>

                    <p className="text-[10px] text-gray-400 font-light leading-snug">{typeObj.desc}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Section B: Hair Type */}
          <div className="space-y-3 pt-2">
            <h3 className="text-xs font-extrabold text-gray-755 tracking-wider text-right">ב. מהו סוג השיער הנוכחי שלך שנטפל בו?</h3>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => onSelectFemaleHairType("straight")}
                className={`py-3.5 px-4 rounded-xl border text-right font-bold text-xs transition-all duration-250 cursor-pointer flex flex-row items-center gap-2 justify-start ${
                  femaleHairType === "straight"
                    ? "bg-brand-purple text-white border-brand-purple shadow-sm"
                    : "bg-[#f9fafb] border-gray-200 text-gray-650 hover:bg-white hover:border-brand-purple/30"
                }`}
              >
                <span>💇‍♀️ שיער חלק / גלי</span>
              </button>

              <button
                type="button"
                onClick={() => onSelectFemaleHairType("curly")}
                className={`py-3.5 px-4 rounded-xl border text-right font-bold text-xs transition-all duration-250 cursor-pointer flex flex-row items-center gap-2 justify-start ${
                  femaleHairType === "curly"
                    ? "bg-brand-purple text-white border-brand-purple shadow-sm"
                    : "bg-[#f9fafb] border-gray-200 text-gray-650 hover:bg-white hover:border-brand-purple/30"
                }`}
              >
                <span>🌀 שיער מתולתל / אפרו</span>
              </button>
            </div>
          </div>

          {/* Section C: Hair Length */}
          <div className="space-y-3 pt-2">
            <h3 className="text-xs font-extrabold text-gray-755 tracking-wider text-right">ג. מהו אורך השיער הנוכחי שלך?</h3>
            <div className="grid grid-cols-3 gap-2.5">
              {[
                { id: "short", label: "קצר (מעל הכתף)" },
                { id: "medium", label: "עד הכתפיים (+₪30)" },
                { id: "long", label: "ארוך / שופע (+₪60)" }
              ].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onSelectFemaleHairLength(item.id as "short" | "medium" | "long");
                    if (femaleServiceType && femaleHairType) {
                      // Fast-forward to the scheduler (Step 4) after a short visual delay to let them see the summary
                      setTimeout(() => {
                        onNext();
                      }, 450);
                    }
                  }}
                  className={`py-4 px-3 rounded-xl border text-right font-semibold text-[11px] transition-all duration-250 cursor-pointer flex flex-row items-center justify-start ${
                    femaleHairLength === item.id
                      ? "bg-brand-purple text-white border-brand-purple shadow-sm"
                      : "bg-[#f9fafb] border-gray-200 text-gray-650 hover:bg-white hover:border-brand-purple/30"
                  }`}
                >
                  <span>{item.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Real-time Dynamic Offer summary for women */}
          {canContinue() && (
            <div className="bg-emerald-50/50 border border-emerald-100 p-4 rounded-2xl flex flex-col sm:flex-row justify-between items-center gap-3">
              <div className="text-right">
                <span className="text-[10px] text-emerald-700 font-extrabold block uppercase tracking-wider">הצעה מותאמת אישית מתוזמנת:</span>
                <span className="font-bold text-gray-900 text-xs sm:text-sm">
                  {femaleServiceTypesList.find((f) => f.id === femaleServiceType)?.name}
                </span>
                <span className="text-gray-500 font-light text-xs block">
                  סגנון: {femaleHairType === "straight" ? "חלק/גלי" : "מתולתלות מיוחד"} | שיער: {
                    femaleHairLength === "short" ? "קצר" : 
                    femaleHairLength === "medium" ? "בינוני" : "ארוך מהרגיל"
                  }
                </span>
              </div>

              <div className="flex items-center gap-4">
                <div className="text-emerald-800 font-bold font-mono text-base bg-emerald-50 px-3 py-1.5 rounded-lg border border-emerald-100 shrink-0">
                  {femaleHairLength === "medium" ? `₪${(femaleServiceTypesList.find(f => f.id === femaleServiceType)?.priceBase || 0) + 30}` : 
                   femaleHairLength === "long" ? `₪${(femaleServiceTypesList.find(f => f.id === femaleServiceType)?.priceBase || 0) + 60}` : 
                   `₪${femaleServiceTypesList.find(f => f.id === femaleServiceType)?.priceBase || 0}`}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Navigation triggers */}
      <div className="pt-4 flex justify-between items-center">
        <button
          type="button"
          onClick={onPrev}
          className="px-5 py-3 hover:bg-gray-100 text-gray-650 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all duration-200 cursor-pointer"
        >
          <ChevronRight className="w-4 h-4" />
          <span>בחזרה למגדר</span>
        </button>

        <button
          disabled={!canContinue()}
          onClick={onNext}
          className={`px-6 py-3.5 rounded-xl text-xs font-bold transition-all duration-300 flex items-center gap-1 shadow-md cursor-pointer ${
            canContinue()
              ? "bg-brand-purple hover:bg-brand-purple-hover text-white"
              : "bg-gray-100 text-gray-400 cursor-not-allowed shadow-none"
          }`}
        >
          <span>המשך לבחירת תאריך</span>
          <ChevronLeft className="w-4 h-4" />
        </button>
      </div>

    </div>
  );
}
