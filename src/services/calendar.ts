import { MASTER_TOR_TIMEZONE } from "../lib/constants";
import type { AppointmentView } from "../types/backend";

export interface CalendarBusinessDetails {
  businessName: string;
  address: string;
  phone: string;
}

const compactUtc = (iso: string) =>
  new Date(iso).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");

const escapeIcs = (value: string) =>
  value
    .replace(/\\/g, "\\\\")
    .replace(/\n/g, "\\n")
    .replace(/,/g, "\\,")
    .replace(/;/g, "\\;");

const calendarDescription = (
  appointment: AppointmentView,
  details: CalendarBusinessDetails,
) =>
  [
    `שירות: ${appointment.serviceName}`,
    `עובד: ${appointment.staffName}`,
    details.phone ? `טלפון העסק: ${details.phone}` : "",
  ]
    .filter(Boolean)
    .join("\n");

export function buildGoogleCalendarUrl(
  appointment: AppointmentView,
  details: CalendarBusinessDetails,
) {
  const query = new URLSearchParams({
    action: "TEMPLATE",
    text: `${details.businessName} — ${appointment.serviceName}`,
    dates: `${compactUtc(appointment.startsAt)}/${compactUtc(appointment.endsAt)}`,
    details: calendarDescription(appointment, details),
    location: details.address,
    ctz: MASTER_TOR_TIMEZONE,
  });
  return `https://calendar.google.com/calendar/render?${query.toString()}`;
}

export function downloadAppointmentIcs(
  appointment: AppointmentView,
  details: CalendarBusinessDetails,
) {
  const now = compactUtc(new Date().toISOString());
  const content = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//MasterTor//Booking//HE",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${appointment.id}@mastertor`,
    `DTSTAMP:${now}`,
    `DTSTART:${compactUtc(appointment.startsAt)}`,
    `DTEND:${compactUtc(appointment.endsAt)}`,
    `SUMMARY:${escapeIcs(`${details.businessName} — ${appointment.serviceName}`)}`,
    `DESCRIPTION:${escapeIcs(calendarDescription(appointment, details))}`,
    `LOCATION:${escapeIcs(details.address)}`,
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ].join("\r\n");

  const blob = new Blob([content], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `mastertor-${appointment.id}.ics`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
