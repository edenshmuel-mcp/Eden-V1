import { MASTER_TOR_TIMEZONE } from "./constants";

const timezoneFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: MASTER_TOR_TIMEZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

const partsToRecord = (date: Date) =>
  Object.fromEntries(
    timezoneFormatter
      .formatToParts(date)
      .filter((part) => part.type !== "literal")
      .map((part) => [part.type, part.value]),
  );

export function jerusalemLocalToUtc(localDate: string, localTime: string) {
  const [year, month, day] = localDate.split("-").map(Number);
  const [hour, minute] = localTime.split(":").map(Number);
  if (![year, month, day, hour, minute].every(Number.isFinite)) {
    throw new Error("invalid_local_datetime");
  }

  const desiredUtcValue = Date.UTC(year, month - 1, day, hour, minute, 0);
  let candidate = new Date(desiredUtcValue);

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const parts = partsToRecord(candidate);
    const representedAsUtc = Date.UTC(
      Number(parts.year),
      Number(parts.month) - 1,
      Number(parts.day),
      Number(parts.hour),
      Number(parts.minute),
      Number(parts.second),
    );
    candidate = new Date(candidate.getTime() + (desiredUtcValue - representedAsUtc));
  }

  return candidate.toISOString();
}

export function formatJerusalemDate(iso: string) {
  return new Intl.DateTimeFormat("he-IL", {
    timeZone: MASTER_TOR_TIMEZONE,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(new Date(iso));
}

export function formatJerusalemTime(iso: string) {
  return new Intl.DateTimeFormat("he-IL", {
    timeZone: MASTER_TOR_TIMEZONE,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date(iso));
}

export function getJerusalemDateInputValue(iso: string) {
  const parts = partsToRecord(new Date(iso));
  return `${parts.year}-${parts.month}-${parts.day}`;
}

export function getJerusalemTimeInputValue(iso: string) {
  const parts = partsToRecord(new Date(iso));
  return `${parts.hour}:${parts.minute}`;
}
