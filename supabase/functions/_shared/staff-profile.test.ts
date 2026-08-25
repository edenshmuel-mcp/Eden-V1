import {
  isStaffGender,
  normalizeProfessionalBio,
} from "./staff-profile.ts";

const assertEquals = <T>(actual: T, expected: T, message: string) => {
  if (actual !== expected) {
    throw new Error(`${message}: expected ${String(expected)}, received ${String(actual)}`);
  }
};

Deno.test("staff gender accepts only the supported technical values", () => {
  assertEquals(isStaffGender("male"), true, "male should be valid");
  assertEquals(isStaffGender("female"), true, "female should be valid");
  assertEquals(isStaffGender("owner"), false, "a role is not a gender");
  assertEquals(isStaffGender(""), false, "empty gender should be invalid");
});
Deno.test("professional bio is trimmed and can remain empty", () => {
  const normalized = normalizeProfessionalBio("  תיאור מקצועי  ");
  assertEquals(normalized.ok, true, "trimmed bio should be valid");
  if (normalized.ok) {
    assertEquals(normalized.value, "תיאור מקצועי", "bio should be trimmed");
  }

  const empty = normalizeProfessionalBio("   ");
  assertEquals(empty.ok, true, "empty bio should be valid");
  if (empty.ok) assertEquals(empty.value, null, "empty bio should be stored as null");
});

Deno.test("professional bio rejects oversized or markup-like content", () => {
  assertEquals(
    normalizeProfessionalBio("א".repeat(161)).ok,
    false,
    "a bio over 160 characters should be rejected",
  );
  assertEquals(
    normalizeProfessionalBio("<script>alert(1)</script>").ok,
    false,
    "markup-like content should be rejected",
  );
  assertEquals(
    normalizeProfessionalBio("תקין\u0000לא תקין").ok,
    false,
    "control characters should be rejected",
  );
});
