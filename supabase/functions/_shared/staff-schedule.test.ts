import {
  filterAppointmentsByStaff,
  getUpcomingWorkingDates,
  getWeekdayForLocalDate,
  validateWorkingHours,
} from "../../../src/lib/staff-schedule.ts";

const assertEquals = <T>(actual: T, expected: T, message: string) => {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    throw new Error(
      `${message}: expected ${JSON.stringify(expected)}, received ${JSON.stringify(actual)}`,
    );
  }
};

Deno.test("weekday mapping uses Sunday 0 through Saturday 6", () => {
  assertEquals(getWeekdayForLocalDate("2026-08-23"), 0, "Sunday should be 0");
  assertEquals(getWeekdayForLocalDate("2026-08-28"), 5, "Friday should be 5");
  assertEquals(getWeekdayForLocalDate("2026-08-29"), 6, "Saturday should be 6");
});

Deno.test("non-working Friday and Saturday are omitted while working days remain", () => {
  assertEquals(
    getUpcomingWorkingDates("2026-08-23", [0, 1, 2, 3, 4]),
    ["2026-08-23", "2026-08-24", "2026-08-25", "2026-08-26", "2026-08-27"],
    "only configured weekdays should be shown",
  );
});

Deno.test("staff without working hours receives no dates", () => {
  assertEquals(
    getUpcomingWorkingDates("2026-08-23", []),
    [],
    "no working-hours rows must not fall back to business hours",
  );
});

Deno.test("calendar appointments remain isolated by stable staff id", () => {
  const appointments = [
    { id: "appointment-matan", staffId: "staff-matan", time: "10:00" },
    { id: "appointment-naor", staffId: "staff-naor", time: "10:00" },
  ];

  assertEquals(
    filterAppointmentsByStaff(appointments, "staff-matan").map((item) => item.id),
    ["appointment-matan"],
    "Matan's calendar should contain only Matan's appointment",
  );
  assertEquals(
    filterAppointmentsByStaff(appointments, "staff-naor").map((item) => item.id),
    ["appointment-naor"],
    "Naor's calendar should contain only Naor's appointment",
  );
  assertEquals(
    filterAppointmentsByStaff(appointments, null).map((item) => item.id),
    ["appointment-matan", "appointment-naor"],
    "the explicit all-staff view should retain both appointments",
  );
});

Deno.test("valid staff-specific working hours are accepted", () => {
  validateWorkingHours([
    { dayIndex: 0, enabled: true, startTime: "09:00", endTime: "18:00" },
    { dayIndex: 5, enabled: false, startTime: "09:00", endTime: "14:00" },
  ]);
});

Deno.test("working hours reject an end time that is not later than the start", () => {
  let error = "";
  try {
    validateWorkingHours([
      { dayIndex: 0, enabled: true, startTime: "18:00", endTime: "09:00" },
    ]);
  } catch (caught) {
    error = caught instanceof Error ? caught.message : String(caught);
  }
  assertEquals(error, "invalid_working_hours_range", "invalid ranges must be rejected");
});
