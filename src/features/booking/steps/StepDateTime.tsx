import React, { useState, useEffect } from "react";
import { Calendar as CalendarIcon, Clock, ChevronRight, ChevronLeft, UserRound } from "lucide-react";
import { getAvailableSlots } from "../../../services/appointments";
import { MASTER_TOR_BRANCH_ID } from "../../../lib/constants";
import { getJerusalemDateInputValue } from "../../../lib/datetime";
import {
  getUpcomingWorkingDates,
  getWeekdayForLocalDate,
} from "../../../lib/staff-schedule";

export interface TimeSlot {
  time: string;
  available: boolean;
  startsAt?: string;
  endsAt?: string;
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
  selectedServiceId: string;
  selectedOptionIds: string[];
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
  selectedServiceId,
  selectedOptionIds,
  stylistsList,
  onSelectStylist
}: StepDateTimeProps) {
  const [timeslots, setTimeslots] = useState<TimeSlot[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [slotsError, setSlotsError] = useState("");
  const checkIfStylistSupportsService = (stylist: any) =>
    Array.isArray(stylist.serviceIds) && stylist.serviceIds.includes(selectedServiceId);
  const selectedStylist = stylistsList?.find((stylist) => stylist.id === selectedStylistId);
  const workingWeekdays: number[] = selectedStylist?.workingWeekdays || [];

  useEffect(() => {
    if (!date || !selectedStylistId || !selectedServiceId) {
      setTimeslots([]);
      return;
    }

    const fetchSlots = async () => {
      setLoadingSlots(true);
      setSlotsError("");
      try {
        const data = await getAvailableSlots({
          branchId: MASTER_TOR_BRANCH_ID,
          staffId: selectedStylistId,
          serviceId: selectedServiceId,
          optionIds: selectedOptionIds,
          localDate: date,
        });
        setTimeslots(data);
      } catch (err: any) {
        console.error("Error fetching slots:", err);
        setSlotsError("אירעה שגיאה בטעינת השעות הפנויות. אנא נסה שנית.");
      } finally {
        setLoadingSlots(false);
      }
    };

    fetchSlots();
  }, [date, selectedStylistId, selectedServiceId, selectedOptionIds.join(",")]);

  const handleTimeClick = (slot: TimeSlot) => {
    if (slot.available) {
      onSelectTime(slot.time, false);
    }
  };

  const formatIsraeliDate = (value: string, includeYear = true) => {
    const [year, month, day] = value.split("-");
    if (!year || !month || !day) return value;
    return includeYear ? `${day}/${month}/${year}` : `${day}/${month}`;
  };

  const today = getJerusalemDateInputValue(new Date().toISOString());
  const dateOptions = getUpcomingWorkingDates(today, workingWeekdays).map((value) => {
    const optionDate = new Date(`${value}T12:00:00.000Z`);
    return {
      value,
      day: optionDate.toLocaleDateString("he-IL", { weekday: "short", timeZone: "UTC" }),
      date: formatIsraeliDate(value, false),
    };
  });

  useEffect(() => {
    if (date && !workingWeekdays.includes(getWeekdayForLocalDate(date))) {
      onChangeDate("");
    }
  }, [date, workingWeekdays.join(","), onChangeDate]);

  return (
    <div className="booking-step datetime-step" dir="rtl">
      <p className="step-intro">
        נא לבחור את היום והשעה הרצויים לטיפול שלך:
      </p>

      {/* Booking Summary Strip */}
      <div className="appointment-context">
        <span className="appointment-context__icon" aria-hidden="true">
          <CalendarIcon />
        </span>
        <div>
          <small>ספר</small>
          <strong>{currentStylistName}</strong>
        </div>
        <div>
          <small>טיפול</small>
          <strong>{currentServiceName} ({currentServicePrice})</strong>
        </div>
      </div>

      {/* Dynamic Stylist Discovery Selection Grid */}
      {stylistsList && stylistsList.length > 0 && (
        <div className="space-y-2 text-right">
          <label className="text-xs font-bold text-gray-700 block mr-1">
            ספרים זמינים לטיפול זה:
          </label>
          <div className="available-staff-list">
            {stylistsList.map((st) => {
              const supports = checkIfStylistSupportsService(st);
              if (!supports) return null;
              
              const isSelected = selectedStylistId === st.id;
              return (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => onSelectStylist?.(st.id)}
                  className={isSelected ? "is-selected" : ""}
                  aria-pressed={isSelected}
                >
                  <UserRound aria-hidden="true" />
                  <span>{st.name}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Date Field */}
      <div className="date-picker-section">
        <label className="field-label" htmlFor="booking-date">
          <span>בחרו יום מבוקש:</span>
          <CalendarIcon aria-hidden="true" />
        </label>
        <div className="date-strip" role="group" aria-label="בחירת יום מבוקש">
          {dateOptions.map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => onChangeDate(option.value)}
              className={date === option.value ? "is-selected" : ""}
              aria-pressed={date === option.value}
            >
              <small>{option.day}</small>
              <strong>{option.date}</strong>
            </button>
          ))}
        </div>
        {dateOptions.length === 0 && (
          <div className="p-4 bg-amber-50 rounded-xl text-amber-800 text-xs text-right">
            לא הוגדרו ימי עבודה זמינים לאיש הצוות שנבחר.
          </div>
        )}
        <div className="date-input-shell">
          <span aria-hidden="true">
            {date ? formatIsraeliDate(date) : "DD/MM/YYYY"}
          </span>
          <CalendarIcon aria-hidden="true" />
          <input
            id="booking-date"
            type="date"
            required
            min={getJerusalemDateInputValue(new Date().toISOString())}
            value={date}
            disabled={workingWeekdays.length === 0}
            onChange={(e) => {
              const nextDate = e.target.value;
              if (!nextDate || workingWeekdays.includes(getWeekdayForLocalDate(nextDate))) {
                onChangeDate(nextDate);
              }
            }}
            className="date-input date-input--native-overlay"
          />
        </div>
      </div>

      {/* Time Slots Area */}
      {date && (
        <div className="timeslot-section">
          <div className="field-label">
            <span>בחרו שעה פנויה:</span>
            <Clock aria-hidden="true" />
          </div>

          <div className="timeslot-legend" aria-label="מקרא זמינות">
            <span><i className="is-available" aria-hidden="true" />פנוי להזמנה</span>
            <span><i className="is-selected" aria-hidden="true" />הבחירה שלך</span>
          </div>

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
            <div className="timeslot-grid">
              {timeslots.map((slot) => {
                const isSelected = selectedTime === slot.time;
                return (
                  <button
                    key={slot.time}
                    onClick={() => handleTimeClick(slot)}
                    type="button"
                    className={`${isSelected ? "is-selected" : ""} is-available`}
                    aria-pressed={isSelected}
                    aria-label={`${slot.time}, פנוי להזמנה`}
                  >
                    <span>{slot.time}</span>
                    <small>
                      פנוי
                    </small>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Selection Notification Indicator */}
      {selectedTime && (
        <div className="selected-time-notice p-3 bg-brand-purple/5 border border-[#e5e7eb] rounded-xl text-xs text-brand-purple text-right font-bold">
          הבחירה שלך: {formatIsraeliDate(date)} בשעה {selectedTime}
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
          <span>בחזרה לשירותים</span>
        </button>

        <button
          disabled={!selectedTime || !date}
          onClick={onNext}
          className="primary-action"
        >
          <ChevronLeft className="w-4 h-4" />
          <span>המשך להזנת פרטים</span>
        </button>
      </div>
    </div>
  );
}
