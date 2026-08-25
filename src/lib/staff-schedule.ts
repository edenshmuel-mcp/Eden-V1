export function getWeekdayForLocalDate(localDate: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(localDate)) {
    throw new Error("invalid_local_date");
  }

  const date = new Date(`${localDate}T12:00:00.000Z`);
  if (Number.isNaN(date.getTime())) {
    throw new Error("invalid_local_date");
  }

  return date.getUTCDay();
}

export function getUpcomingWorkingDates(
  startLocalDate: string,
  workingWeekdays: number[],
  calendarDayCount = 7,
) {
  const allowedWeekdays = new Set(
    workingWeekdays.filter((weekday) => Number.isInteger(weekday) && weekday >= 0 && weekday <= 6),
  );
  const startDate = new Date(`${startLocalDate}T12:00:00.000Z`);

  if (Number.isNaN(startDate.getTime()) || calendarDayCount <= 0) return [];

  return Array.from({ length: calendarDayCount }, (_, index) => {
    const candidate = new Date(startDate);
    candidate.setUTCDate(candidate.getUTCDate() + index);
    return candidate;
  })
    .filter((candidate) => allowedWeekdays.has(candidate.getUTCDay()))
    .map((candidate) => candidate.toISOString().slice(0, 10));
}

export function filterAppointmentsByStaff<T extends { staffId: string }>(
  appointments: T[],
  staffId?: string | null,
) {
  if (!staffId) return appointments;
  return appointments.filter((appointment) => appointment.staffId === staffId);
}
