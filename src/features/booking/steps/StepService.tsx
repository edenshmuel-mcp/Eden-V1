import React, { useState, useEffect } from "react";
import { Clock3, Sparkles, ChevronRight, ChevronLeft, Check, Scissors, Brush, Wind, HeartPulse } from "lucide-react";
import straightHairPortrait from "../../../assets/salon-mockups/hair-straight.webp";
import curlyHairPortrait from "../../../assets/salon-mockups/hair-curly.webp";
import { getLegacyServicesForStaff } from "../../../services/catalog";

// Types
export interface ServiceSelection {
  id: string;
  name: string;
  price: string;
  duration: string;
  optionIds?: string[];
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

const getIcon = (serviceName: string) => {
  if (serviceName.includes("צבע") || serviceName.includes("גוונים")) return Brush;
  if (serviceName.includes("פן")) return Wind;
  if (serviceName.includes("שיקום") || serviceName.includes("הזנה")) return HeartPulse;
  return Scissors;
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

  const [maleServices, setMaleServices] = useState<any[]>([]);
  const [femaleServiceTypesList, setFemaleServiceTypesList] = useState<any[]>([]);
  const [servicesLoading, setServicesLoading] = useState(true);
  const [servicesError, setServicesError] = useState("");

  useEffect(() => {
    if (!selectedStylist) {
      setMaleServices([]);
      setFemaleServiceTypesList([]);
      setServicesLoading(false);
      return;
    }

    setServicesLoading(true);
    setServicesError("");
    getLegacyServicesForStaff(selectedStylist)
      .then((data) => {
        setMaleServices(data.maleServices || []);
        setFemaleServiceTypesList(data.femaleServiceTypesList || []);
      })
      .catch((err) => {
        console.error("Error fetching services in wizard:", err);
        setServicesError("לא הצלחנו לטעון את השירותים. אפשר לנסות שוב בעוד רגע.");
      })
      .finally(() => setServicesLoading(false));
  }, [selectedStylist]);

  // Auto calculate and propagate service details for women when they select all 3 parameters
  useEffect(() => {
    if (gender === "female" && femaleServiceType && femaleHairType && femaleHairLength) {
      const selectedTypeObj = femaleServiceTypesList.find((f) => f.id === femaleServiceType);
      if (selectedTypeObj) {
        const hairTypeLabel = femaleHairType === "straight" ? "חלק" : "מתולתל";
        const hairLengthLabel = 
          femaleHairLength === "short" ? "קצר" : 
          femaleHairLength === "medium" ? "עד הכתפיים" : "ארוך";

        const generatedName = `${selectedTypeObj.name} (${hairTypeLabel}, שיער ${hairLengthLabel})`;
        const hairTypeOption = selectedTypeObj.hairTypeOptions?.find(
          (option: any) => option.slug === femaleHairType,
        );
        const hairLengthOption = selectedTypeObj.hairLengthOptions?.find(
          (option: any) => option.slug === femaleHairLength,
        );
        const selectedOptions = [hairTypeOption, hairLengthOption].filter(Boolean);
        const finalPrice =
          selectedTypeObj.priceBase +
          selectedOptions.reduce(
            (total: number, option: any) => total + option.priceDeltaAgorot / 100,
            0,
          );
        const finalDuration =
          selectedTypeObj.durationBase +
          selectedOptions.reduce(
            (total: number, option: any) => total + option.durationDeltaMinutes,
            0,
          );
        
        onSelectService({
          id: selectedTypeObj.id,
          name: generatedName,
          price: `₪${finalPrice}`,
          duration: `${finalDuration} דק׳`,
          optionIds: selectedOptions.map((option: any) => option.id),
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
    <div className="booking-step service-step">
      {servicesLoading && (
        <div className="rounded-2xl border border-gray-200 bg-gray-50 p-5 text-center text-sm text-gray-500">
          טוען שירותים ומחירים...
        </div>
      )}
      {servicesError && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-center text-sm text-rose-700">
          {servicesError}
        </div>
      )}
      
      {/* 1. MALE SERVICE CHOICE PANEL */}
      {gender === "male" && (
        <div className="space-y-4">
          <p className="step-intro">
            נא לבחור שירות תספורת מתאים אצל המאסטר <strong>{selectedStylistName}</strong>:
          </p>
          <div className="service-card-grid grid grid-cols-1 sm:grid-cols-2 gap-4">
            {maleServices.map((srv) => {
              const isSelected = selectedServiceId === srv.id;
              return (
                <button
                  key={srv.id}
                  type="button"
                  onClick={() => onSelectService(srv)}
                  className={`service-card ${isSelected ? "is-selected" : ""} p-5 rounded-2xl border text-right transition-all duration-300 relative flex flex-col justify-between h-[120px] cursor-pointer group ${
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
          <div className="service-note bg-brand-purple/5 border border-brand-purple/10 rounded-2xl p-4 flex items-center gap-2.5 text-brand-purple font-medium text-xs justify-end">
            <span>לבניית חוויה סלונית מותאמת אישית אצל <strong>{selectedStylistName}</strong></span>
            <Sparkles className="w-4 h-4" />
          </div>

          {/* Section A: Type of Service */}
          <div className="space-y-3">
            <h3 className="text-xs font-extrabold text-gray-750 tracking-wider text-right">א. בחרי את סוג השירות המבוקש:</h3>
            <div className="service-card-grid grid grid-cols-1 sm:grid-cols-2 gap-3">
              {femaleServiceTypesList.map((typeObj) => {
                const IconComp = getIcon(typeObj.name);
                const isSelected = femaleServiceType === typeObj.id;
                return (
                  <button
                    key={typeObj.id}
                    type="button"
                    onClick={() => onSelectFemaleServiceType(typeObj.id)}
                    className={`service-card service-card--detailed ${isSelected ? "is-selected" : ""} p-4 rounded-xl border text-right transition-all duration-200 flex flex-col justify-between h-[110px] cursor-pointer group ${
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
            <div className="service-pill-grid">
              <button
                type="button"
                onClick={() => onSelectFemaleHairType("straight")}
                className={`service-pill ${
                  femaleHairType === "straight"
                    ? "is-selected"
                    : ""
                }`}
                aria-pressed={femaleHairType === "straight"}
              >
                <img className="service-pill__image" src={straightHairPortrait} alt="" width="720" height="720" loading="lazy" />
                <Wind aria-hidden="true" />
                <span>שיער חלק / גלי</span>
              </button>

              <button
                type="button"
                onClick={() => onSelectFemaleHairType("curly")}
                className={`service-pill ${
                  femaleHairType === "curly"
                    ? "is-selected"
                    : ""
                }`}
                aria-pressed={femaleHairType === "curly"}
              >
                <img className="service-pill__image" src={curlyHairPortrait} alt="" width="720" height="720" loading="lazy" />
                <HeartPulse aria-hidden="true" />
                <span>שיער מתולתל / אפרו</span>
              </button>
            </div>
          </div>

          {/* Section C: Hair Length */}
          <div className="space-y-3 pt-2">
            <h3 className="text-xs font-extrabold text-gray-755 tracking-wider text-right">ג. מהו אורך השיער הנוכחי שלך?</h3>
            <div className="hair-length-grid grid grid-cols-3 gap-2.5">
              {[
                { id: "short", label: "קצר (מעל הכתף)" },
                { id: "medium", label: "עד הכתפיים (+₪30)" },
                { id: "long", label: "ארוך / שופע (+₪60)" }
              ].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectFemaleHairLength(item.id as "short" | "medium" | "long")}
                  className={`hair-length-option ${femaleHairLength === item.id ? "is-selected" : ""} py-4 px-3 rounded-xl border text-right font-semibold text-[11px] transition-all duration-250 cursor-pointer flex flex-row items-center justify-start ${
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
            <div className="custom-service-summary bg-emerald-50/50 border border-emerald-100 p-4 rounded-2xl flex flex-col sm:flex-row justify-between items-center gap-3">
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
      <div className="step-actions">
        <button
          type="button"
          onClick={onPrev}
          className="secondary-action"
        >
          <ChevronRight className="w-4 h-4" />
          <span>בחזרה למגדר</span>
        </button>

        <button
          disabled={!canContinue()}
          onClick={onNext}
          className="primary-action"
        >
          <span>המשך לבחירת תאריך</span>
          <ChevronLeft className="w-4 h-4" />
        </button>
      </div>

    </div>
  );
}
