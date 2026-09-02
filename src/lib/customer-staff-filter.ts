export type CustomerStaffFilter = "all" | "unassigned" | string;

export interface CustomerWithActiveStaff {
  activeStaffIds?: string[];
}

export function filterCustomersByActiveStaff<T extends CustomerWithActiveStaff>(
  customers: T[],
  selectedStaffId: CustomerStaffFilter,
): T[] {
  if (selectedStaffId === "all") return customers;

  if (selectedStaffId === "unassigned") {
    return customers.filter((customer) => !customer.activeStaffIds?.length);
  }

  return customers.filter((customer) =>
    customer.activeStaffIds?.includes(selectedStaffId),
  );
}
