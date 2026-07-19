import React, { useState, useEffect } from "react";
import { Calendar as CalendarIcon, Clock, AlertCircle, ChevronRight, ChevronLeft } from "lucide-react";

export interface TimeSlot {
  time: string;
  available: boolean;
}

interface StepDateTimeProps {
  date: string;
  onChangeDate: (date: string) => void;
  selectedTime: string;
  onSelectTime: (time: string, isWaitlist: boolean) => void;
  isWaitlisted: boolean;
  onNext: () => void;
  onPrev: () => void;
  currentStylistName: string;
  currentServiceName: string;
  currentServicePrice: string;
  selectedStylistId: string;
  serviceDuration: number;
  stylistsList?: any[];
  onSelectStylist?: (id: string) => void;
}

export default function StepDateTime({
  date,
  onChangeDate,
  selectedTime,
  onSelectTime,
  isWaitlisted,
  onNext,
  onPrev,
  currentStylistName,
  currentServiceName,
  currentServicePrice,
  selectedStylistId,
  serviceDuration,
  stylistsList,
  onSelectStylist
}: StepDateTimeProps) {
  const [timeslots, setTimeslots] = useState<TimeSlot[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [slotsError, setSlotsError] = useState("");
  const [showWaitlistDialog, setShowWaitlistDialog] = useState(false);
  const [pendingSelection, setPendingSelection] = useState("");

  const checkIfStylistSupportsService = (stylist: any, srvName: string) => {
    if (!srvName) return false;
    if (stylist.id === "matan" || stylist.id === "naor") {
      return true;
    }
    const services = stylist.services || {};
    const maleList = services.maleServices || [];
    const femaleList = services.femaleServiceTypesList || [];
    const combinedList = services.combinedServices || [];
    
    const cleanName = (name: string) => name.toLowerCase().replace(/\s+/g, "").split("(")[0];
    const targetClean = cleanName(srvName);
    
    const hasMale = maleList.some((s: any) => cleanName(s.name) === targetClean || targetClean.includes(cleanName(s.name)) || cleanName(s.name).includes(targetClean));
    const hasFemale = femaleList.some((s: any) => cleanName(s.name) === targetClean || targetClean.includes(cleanName(s.name)) || cleanName(s.name).includes(targetClean));
    const hasCombined = combinedList.some((s: any) => cleanName(s.name) === targetClean || targetClean.includes(cleanName(s.name)) || cleanName(s.name).includes(targetClean));
    
    return hasMale || hasFemale || hasCombined;
  };

  useEffect(() => {
    if (!date || !selectedStylistId) {
      setTimeslots([]);
      return;
    }

    const fetchSlots = async () => {
      setLoadingSlots(true);
      setSlotsError("");
      try {
        const response = await fetch(`/api/availability?staffId=${selectedStylistId}&date=${date}&duration=${serviceDuration}`);
        if (!response.ok) {
          throw new Error("נכשל באחזור חלונות זמן תור");
        }
        const data = await response.json();
        setTimeslots(data.slots || []);
      } catch (err: any) {
        console.error("Error fetching slots:", err);
        setSlotsError("אירעה שגיאה בטעינת השעות הפנויות. אנא נסה שנית.");
      } finally {
        setLoadingSlots(false);
      }
    };

    fetchSlots();
  }, [date, selectedStylistId, serviceDuration]);

  const handleTimeClick = (slot: TimeSlot) => {
    if (!slot.available) {
      setPendingSelection(slot.time);
      setShowWaitlistDialog(true);
    } else {
      onSelectTime(slot.time, false);
      setShowWaitlistDialog(false);
    }
  };

  const acceptWaitlist = () => {
    onSelectTime(pendingSelection, true);
    setShowWaitlistDialog(false);
  };

  const declineWaitlist = () => {
    setPendingSelection("");
    setShowWaitlistDialog(false);
  };

  return (
    <div className="space-y-6 text-right" dir="rtl">
      <p className="text-sm text-gray-500">
        נא לבחור את היום והשעה הרצויים לטיפול שלך:
      </p>

      {/* Booking Summary Strip */}
      <div className="bg-[#f9fafb] p-3.5 rounded-xl border border-gray-100 text-xs flex justify-between text-gray-650">
        <span>ספר: <strong className="text-gray-800">{currentStylistName}</strong></span>
        <span>טיפול: <strong className="text-gray-800">{currentServiceName} ({currentServicePrice})</strong></span>
      </div>

      {/* Dynamic Stylist Discovery Selection Grid */}
      {stylistsList && stylistsList.length > 0 && (
        <div className="space-y-2 text-right">
          <label className="text-xs font-bold text-gray-700 block mr-1">
            ספרים זמינים לטיפול זה:
          </label>
          <div className="flex flex-row flex-wrap gap-2 justify-start">
            {stylistsList.map((st) => {
              const supports = checkIfStylistSupportsService(st, currentServiceName);
              if (!supports) return null;
              
              const isSelected = selectedStylistId === st.id;
              return (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => onSelectStylist?.(st.id)}
                  className={`px-3.5 py-2 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                    isSelected
                      ? "bg-brand-purple border-brand-purple text-white shadow-xs"
                      : "bg-white border-gray-200 text-gray-700 hover:border-brand-purple/35"
                  }`}
                >
                  💇‍♂️ {st.name}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Date Field */}
      <div className="space-y-2.5">
        <label className="text-xs font-bold text-gray-755 block mr-1 flex items-center gap-1.5 justify-end">
          <span>בחרו יום מבוקש:</span>
          <CalendarIcon className="w-4 h-4 text-brand-purple" />
        </label>
        <input
          type="date"
          required
          min={new Date().toISOString().split("T")[0]}
          value={date}
          onChange={(e) => onChangeDate(e.target.value)}
          className="w-full px-4 py-3 bg-[#f9fafb] border border-gray-200 focus:border-brand-purple focus:bg-white rounded-xl text-sm outline-none transition-all duration-200 text-right font-medium"
        />
      </div>

      {/* Time Slots Area */}
      {date && (
        <div className="space-y-3">
          <label className="text-xs font-bold text-gray-755 block mr-1 flex items-center gap-1.5 justify-end">
            <span>בחרו שעה פנויה:</span>
            <Clock className="w-4 h-4 text-brand-purple" />
          </label>

          {loadingSlots ? (
            <div className="flex flex-col items-center justify-center py-6 gap-2 text-gray-400">
              <div className="w-6 h-6 border-2 border-brand-purple border-t-transparent rounded-full animate-spin" />
              <span className="text-xs">בודק זמינות תורים בזמן אמת...</span>
            </div>
          ) : slotsError ? (
            <div className="p-3 bg-rose-50 border border-rose-100 text-rose-800 text-xs rounded-xl text-right">
              {slotsError}
            </div>
          ) : timeslots.length === 0 ? (
            <div className="p-4 bg-amber-50 rounded-xl text-amber-800 text-xs text-right">
              אין שעות פעילות או תורים זמינים ליום זה.
            </div>
          ) : (
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
              {timeslots.map((slot) => {
                const isSelected = selectedTime === slot.time;
                return (
                  <button
                    key={slot.time}
                    onClick={() => handleTimeClick(slot)}
                    type="button"
                    className={`py-3.5 px-2 rounded-xl text-xs font-semibold text-center transition-all duration-300 flex flex-col items-center justify-center gap-1 cursor-pointer ${
                      isSelected
                        ? "bg-brand-purple text-white shadow-md font-bold scale-[1.03]"
                        : slot.available
                          ? "bg-emerald-50/45 border border-emerald-100 text-emerald-800 hover:bg-emerald-50"
                          : "bg-rose-50/40 border border-rose-100 text-rose-800 hover:bg-rose-100"
                    }`}
                  >
                    <span className="text-sm font-bold font-mono">{slot.time}</span>
                    <span className="text-[9px] font-normal leading-none opacity-85 font-sans">
                      {slot.available ? "פנוי" : "המתנה ⏳"}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Simulated Waitlist Modal */}
      {showWaitlistDialog && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-5 space-y-4 animate-fade-in text-right">
          <div className="flex flex-row items-start gap-4">
            <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <h4 className="text-sm font-bold text-amber-900">השעה {pendingSelection} כבר תפוסה במערכת</h4>
              <p className="text-xs text-amber-800 leading-relaxed">
                האם תרצו להיכנס לרשימת המתנה חכמה עבור שעה זו? במקרה של ביטול (שקורה לעיתים קרובות), תקבלו הודעת WhatsApp מיידית להזמנת השירות.
              </p>
            </div>
          </div>
          <div className="flex gap-2 justify-end">
            <button
              type="button"
              onClick={acceptWaitlist}
              className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-xs font-bold transition-colors cursor-pointer"
            >
              כן, היכנס לרשימת המתנה
            </button>
            <button
              type="button"
              onClick={declineWaitlist}
              className="px-4 py-2 hover:bg-amber-100 text-amber-850 rounded-lg text-xs font-medium transition-colors cursor-pointer"
            >
              ביטול
            </button>
          </div>
        </div>
      )}

      {/* Selection Notification Indicator */}
      {selectedTime && (
        <div className="p-3 bg-brand-purple/5 border border-[#e5e7eb] rounded-xl text-xs text-brand-purple text-right font-bold">
          שעה שנבחרה: {selectedTime} {isWaitlisted && "(ברשימת המתנה)"}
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
          <span>בחזרה לשירותים</span>
        </button>

        <button
          disabled={!selectedTime || !date}
          onClick={onNext}
          className={`px-6 py-3.5 rounded-xl text-xs font-bold transition-all duration-300 flex items-center gap-1 shadow-md cursor-pointer ${
            selectedTime && date
              ? "bg-brand-purple hover:bg-brand-purple-hover text-white" 
              : "bg-gray-100 text-gray-400 cursor-not-allowed shadow-none"
          }`}
        >
          <ChevronLeft className="w-4 h-4" />
          <span>המשך להזנת פרטים</span>
        </button>
      </div>
    </div>
  );
}
