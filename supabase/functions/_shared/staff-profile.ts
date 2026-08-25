export type StaffGender = "male" | "female";

export const isStaffGender = (value: unknown): value is StaffGender =>
  value === "male" || value === "female";

type BioValidationResult =
  | { ok: true; value: string | null }
  | { ok: false };

export const normalizeProfessionalBio = (value: unknown): BioValidationResult => {
  if (value === undefined || value === null) return { ok: true, value: null };
  if (typeof value !== "string") return { ok: false };

  const normalized = value.trim();
  if (!normalized) return { ok: true, value: null };
  if (normalized.length > 160) return { ok: false };
  if (/[<>\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/u.test(normalized)) {
    return { ok: false };
  }

  return { ok: true, value: normalized };
};
