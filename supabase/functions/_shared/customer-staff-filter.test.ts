import {
  filterCustomersByActiveStaff,
} from "../../../src/lib/customer-staff-filter.ts";

const customers = [
  { id: "matan-1", activeStaffIds: ["matan"] },
  { id: "matan-2", activeStaffIds: ["matan", "matan"] },
  { id: "naor-1", activeStaffIds: ["naor"] },
  { id: "shared", activeStaffIds: ["matan", "naor"] },
  { id: "legacy", activeStaffIds: [] },
];

Deno.test("customer staff filter uses stable appointment staff ids", () => {
  const matan = filterCustomersByActiveStaff(customers, "matan");
  const naor = filterCustomersByActiveStaff(customers, "naor");

  if (matan.map(({ id }) => id).join(",") !== "matan-1,matan-2,shared") {
    throw new Error("matan_filter_mismatch");
  }
  if (naor.map(({ id }) => id).join(",") !== "naor-1,shared") {
    throw new Error("naor_filter_mismatch");
  }
});

Deno.test("unassigned filter contains only customers without an active staff appointment", () => {
  const unassigned = filterCustomersByActiveStaff(customers, "unassigned");
  if (unassigned.length !== 1 || unassigned[0].id !== "legacy") {
    throw new Error("unassigned_filter_mismatch");
  }
});

Deno.test("all staff filter returns each customer exactly once", () => {
  const all = filterCustomersByActiveStaff(customers, "all");
  if (all.length !== customers.length || new Set(all.map(({ id }) => id)).size !== all.length) {
    throw new Error("all_filter_contains_duplicates");
  }
});
