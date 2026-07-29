import React, { useEffect, useRef, useState } from "react";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

interface BrandDatePickerProps {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
}

const monthNames = [
  "ינואר",
  "פברואר",
  "מרץ",
  "אפריל",
  "מאי",
  "יוני",
  "יולי",
  "אוגוסט",
  "ספטמבר",
  "אוקטובר",
  "נובמבר",
  "דצמבר",
];

const weekDays = ["א", "ב", "ג", "ד", "ה", "ו", "ש"];

const parseIsoDate = (value: string) => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
};

const toIsoDate = (date: Date) =>
  [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");

const toDisplayDate = (value: string) => {
  const date = parseIsoDate(value);
  if (!date) return "";
  return [
    String(date.getDate()).padStart(2, "0"),
    String(date.getMonth() + 1).padStart(2, "0"),
    date.getFullYear(),
  ].join("/");
};

const isSameDate = (left: Date, right: Date) =>
  left.getFullYear() === right.getFullYear() &&
  left.getMonth() === right.getMonth() &&
  left.getDate() === right.getDate();

export default function BrandDatePicker({
  id = "brand-date-picker",
  value,
  onChange,
  required = false,
}: BrandDatePickerProps) {
  const selectedDate = parseIsoDate(value);
  const [isOpen, setIsOpen] = useState(false);
  const [viewDate, setViewDate] = useState(
    () => selectedDate ?? new Date(),
  );
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (selectedDate) {
      setViewDate(selectedDate);
    }
  }, [value]);

  useEffect(() => {
    if (!isOpen) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsOpen(false);
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  const firstDay = new Date(
    viewDate.getFullYear(),
    viewDate.getMonth(),
    1,
  );
  const gridStart = new Date(firstDay);
  gridStart.setDate(firstDay.getDate() - firstDay.getDay());
  const calendarDays = Array.from({ length: 42 }, (_, index) => {
    const date = new Date(gridStart);
    date.setDate(gridStart.getDate() + index);
    return date;
  });
  const today = new Date();

  const changeMonth = (direction: number) => {
    setViewDate(
      (current) =>
        new Date(current.getFullYear(), current.getMonth() + direction, 1),
    );
  };

  const chooseDate = (date: Date) => {
    onChange(toIsoDate(date));
    setViewDate(date);
    setIsOpen(false);
  };

  return (
    <div ref={containerRef} className="brand-date-picker" dir="rtl">
      <button
        id={id}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        aria-controls={`${id}-calendar`}
        onClick={() => setIsOpen((open) => !open)}
        className="brand-date-picker__trigger"
      >
        <span className={value ? "" : "brand-date-picker__placeholder"}>
          {toDisplayDate(value) || "DD/MM/YYYY"}
        </span>
        <CalendarDays aria-hidden="true" />
      </button>

      {required && (
        <input
          type="hidden"
          name={`${id}-value`}
          value={value}
          required
        />
      )}

      {isOpen && (
        <div
          id={`${id}-calendar`}
          role="dialog"
          aria-label="בחירת תאריך"
          className="brand-date-picker__popover"
        >
          <div className="brand-date-picker__heading">
            <button
              type="button"
              onClick={() => changeMonth(-1)}
              aria-label="החודש הקודם"
            >
              <ChevronRight aria-hidden="true" />
            </button>
            <strong>
              {monthNames[viewDate.getMonth()]} {viewDate.getFullYear()}
            </strong>
            <button
              type="button"
              onClick={() => changeMonth(1)}
              aria-label="החודש הבא"
            >
              <ChevronLeft aria-hidden="true" />
            </button>
          </div>

          <div className="brand-date-picker__weekdays" aria-hidden="true">
            {weekDays.map((day) => (
              <span key={day}>{day}</span>
            ))}
          </div>

          <div className="brand-date-picker__days">
            {calendarDays.map((date) => {
              const isCurrentMonth = date.getMonth() === viewDate.getMonth();
              const isSelected = Boolean(
                selectedDate && isSameDate(date, selectedDate),
              );
              const isToday = isSameDate(date, today);

              return (
                <button
                  key={toIsoDate(date)}
                  type="button"
                  onClick={() => chooseDate(date)}
                  aria-label={toDisplayDate(toIsoDate(date))}
                  aria-pressed={isSelected}
                  className={[
                    !isCurrentMonth ? "is-outside" : "",
                    isToday ? "is-today" : "",
                    isSelected ? "is-selected" : "",
                  ]
                    .filter(Boolean)
                    .join(" ")}
                >
                  {date.getDate()}
                </button>
              );
            })}
          </div>

          <div className="brand-date-picker__footer">
            <button type="button" onClick={() => chooseDate(today)}>
              היום
            </button>
            <span>התאריך יוצג בפורמט DD/MM/YYYY</span>
          </div>
        </div>
      )}
    </div>
  );
}
