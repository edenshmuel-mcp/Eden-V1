export type ServiceWithPriceAndDuration = {
  id: string;
  priceAgorot: number;
  durationMinutes: number;
};

export type StaffServiceAssignment = {
  serviceId: string;
  priceOverrideAgorot: number | null;
  durationOverrideMinutes: number | null;
};

export function getEffectiveServicesForStaff<T extends ServiceWithPriceAndDuration>(
  services: T[],
  assignments: StaffServiceAssignment[],
) {
  const assignmentByServiceId = new Map(
    assignments.map((assignment) => [assignment.serviceId, assignment]),
  );

  return services.flatMap((service) => {
    const assignment = assignmentByServiceId.get(service.id);
    if (!assignment) return [];

    return [{
      ...service,
      priceAgorot: assignment.priceOverrideAgorot ?? service.priceAgorot,
      durationMinutes:
        assignment.durationOverrideMinutes ?? service.durationMinutes,
    }];
  });
}
