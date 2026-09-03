import type { Session, User } from "@supabase/supabase-js";

export type BusinessRole = "owner" | "manager" | "staff";
export type AppRole = BusinessRole | "customer" | "guest";
export type AppointmentStatus =
  | "pending"
  | "confirmed"
  | "in_progress"
  | "completed"
  | "cancelled"
  | "no_show";

export interface AppUserContext {
  user: User | null;
  session: Session | null;
  email: string;
  name: string;
  role: AppRole;
  businessId?: string;
  staffId?: string;
}

export interface BookingStaff {
  id: string;
  name: string;
  bio?: string;
  avatarUrl?: string;
  workingWeekdays: number[];
}

export interface BookingOption {
  id: string;
  groupId: string;
  groupSlug: string;
  name: string;
  slug: string;
  priceDeltaAgorot: number;
  durationDeltaMinutes: number;
}

export interface BookingService {
  id: string;
  categoryId: string;
  categoryAudience: "male" | "female" | "combined";
  name: string;
  description?: string;
  priceAgorot: number;
  durationMinutes: number;
  options: BookingOption[];
}

export interface BookingStaffService {
  serviceId: string;
  priceOverrideAgorot: number | null;
  durationOverrideMinutes: number | null;
}

export interface BookingCatalog {
  business: {
    id: string;
    name: string;
    phone: string;
    address: string;
  };
  branch: {
    id: string;
    name: string;
    phone: string;
    address: string;
    timezone: string;
  };
  staff: BookingStaff[];
  services: BookingService[];
  staffServiceIds: Record<string, string[]>;
  staffServices: Record<string, BookingStaffService[]>;
}

export interface AppointmentView {
  id: string;
  businessId: string;
  branchId: string;
  staffId: string;
  staffName: string;
  serviceId: string;
  serviceName: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  startsAt: string;
  endsAt: string;
  priceAgorot: number;
  durationMinutes: number;
  optionIds: string[];
  status: AppointmentStatus;
  source: "authenticated" | "guest" | "admin";
  createdAt: string;
}

export interface AppointmentMutationInput {
  businessId: string;
  branchId: string;
  staffId: string;
  serviceId: string;
  optionIds: string[];
  startsAt: string;
  fullName: string;
  phone: string;
  email?: string;
  notes?: string;
}
