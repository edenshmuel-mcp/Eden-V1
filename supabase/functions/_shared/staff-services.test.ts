import { getEffectiveServicesForStaff } from "../../../src/lib/staff-services.ts";

const assertEquals = <T>(actual: T, expected: T, message: string) => {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    throw new Error(
      `${message}: expected ${JSON.stringify(expected)}, received ${JSON.stringify(actual)}`,
    );
  }
};

const services = [
  {
    id: "shared-service",
    priceAgorot: 10000,
    durationMinutes: 30,
  },
];

Deno.test("staff-specific price and duration overrides do not leak", () => {
  assertEquals(
    getEffectiveServicesForStaff(services, [{
      serviceId: "shared-service",
      priceOverrideAgorot: 12000,
      durationOverrideMinutes: 45,
    }]).map((service) => [service.priceAgorot, service.durationMinutes]),
    [[12000, 45]],
    "the selected staff member should receive only their overrides",
  );

  assertEquals(
    getEffectiveServicesForStaff(services, [{
      serviceId: "shared-service",
      priceOverrideAgorot: null,
      durationOverrideMinutes: null,
    }]).map((service) => [service.priceAgorot, service.durationMinutes]),
    [[10000, 30]],
    "another staff member should retain the general catalog values",
  );
});

Deno.test("staff without explicit assignments receives no services", () => {
  assertEquals(
    getEffectiveServicesForStaff(services, []),
    [],
    "services must never be assigned automatically",
  );
});
