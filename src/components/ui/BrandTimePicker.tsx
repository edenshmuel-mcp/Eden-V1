import React from "react";
import { Clock3 } from "lucide-react";

interface BrandTimePickerProps {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
}

const timeGroups = [
  { label: "לילה", startHour: 0, endHour: 5 },
  { label: "בוקר", startHour: 6, endHour: 11 },
  { label: "צהריים", startHour: 12, endHour: 17 },
  { label: "ערב", startHour: 18, endHour: 23 },
].map((group) => ({
  ...group,
  times: Array.from(
    { length: (group.endHour - group.startHour + 1) * 4 },
    (_, index) => {
      const totalMinutes = group.startHour * 60 + index * 15;
      const hour = Math.floor(totalMinutes / 60);
      const minute = totalMinutes % 60;
      return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
    },
  ),
}));

export default function BrandTimePicker({
  id = "brand-time-picker",
  value,
  onChange,
  required = false,
}: BrandTimePickerProps) {
  return (
    <div className="brand-time-picker">
      <select
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        required={required}
        aria-label="בחירת שעה בפורמט 24 שעות"
      >
        {timeGroups.map((group) => (
          <optgroup key={group.label} label={group.label}>
            {group.times.map((time) => (
              <option key={time} value={time}>
                {time}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
      <Clock3 aria-hidden="true" />
    </div>
  );
}
