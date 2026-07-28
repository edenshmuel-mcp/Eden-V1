import { jerusalemLocalToUtc } from "../lib/datetime";
import { requireSupabaseConfiguration, supabase } from "../lib/supabase";
import type {
  AppointmentMutationInput,
  AppointmentStatus,
  AppointmentView,
} from "../types/backend";
import { throwIfError } from "./errors";

export interface AvailableSlot {
  time: string;
  startsAt: string;
  endsAt: string;
  available: true;
}

const rpcError = (error: { message?: string } | null) => {
  if (!error) return;
  const knownCode = [
    "slot_unavailable",
    "staff_unavailable",
    "outside_working_hours",
    "minimum_advance_not_met",
    "maximum_advance_exceeded",
    "invalid_phone",
    "invalid_full_name",
    "invalid_service_options",
    "service_not_available_for_staff",
    "appointment_not_editable",
    "cancellation_window_closed",
    "invalid_status_transition",
    "customer_identity_conflict",
    "permission_denied",
    "session_expired",
  ].find((code) => error.message?.includes(code));
  throw new Error(knownCode || error.message || "backend_error");
};

export async function getAvailableSlots(input: {
  branchId: string;
  staffId: string;
  serviceId: string;
  optionIds?: string[];
  localDate: string;
}): Promise<AvailableSlot[]> {
  requireSupabaseConfiguration();
  const { data, error } = await supabase.rpc("get_available_slots", {
    p_branch_id: input.branchId,
    p_staff_id: input.staffId,
    p_service_id: input.serviceId,
    p_option_ids: input.optionIds || [],
    p_local_date: input.localDate,
  });
  rpcError(error);

  return ((data || []) as Array<{
    slot_time: string;
    starts_at: string;
    ends_at: string;
    available: boolean;
  }>).map((slot) => ({
    time: slot.slot_time,
    startsAt: slot.starts_at,
    endsAt: slot.ends_at,
    available: true,
  }));
}

export async function createAppointment(
  input: AppointmentMutationInput,
  mode: "authenticated" | "guest",
) {
  requireSupabaseConfiguration();

  if (mode === "guest") {
    const { data, error } = await supabase.functions.invoke(
      "create-guest-appointment",
      {
        body: {
          businessId: input.businessId,
          branchId: input.branchId,
          staffId: input.staffId,
          serviceId: input.serviceId,
          optionIds: input.optionIds,
          startsAt: input.startsAt,
          fullName: input.fullName,
          phone: input.phone,
          email: input.email,
          notes: input.notes,
        },
      },
    );
    if (error) {
      const context = await error.context?.json?.().catch(() => null);
      throw new Error(context?.error || error.message || "booking_failed");
    }
    return data.appointment as Record<string, unknown>;
  }

  const { data, error } = await supabase.rpc(
    "create_authenticated_appointment",
    {
      p_business_id: input.businessId,
      p_branch_id: input.branchId,
      p_staff_id: input.staffId,
      p_service_id: input.serviceId,
      p_option_ids: input.optionIds,
      p_starts_at: input.startsAt,
      p_full_name: input.fullName,
      p_phone: input.phone,
      p_notes: input.notes || null,
    },
  );
  rpcError(error);
  return data as Record<string, unknown>;
}

export async function createAdminAppointment(input: AppointmentMutationInput) {
  const { data, error } = await supabase.rpc("admin_create_appointment", {
    p_business_id: input.businessId,
    p_branch_id: input.branchId,
    p_staff_id: input.staffId,
    p_service_id: input.serviceId,
    p_option_ids: input.optionIds,
    p_starts_at: input.startsAt,
    p_full_name: input.fullName,
    p_phone: input.phone,
    p_email: input.email || null,
    p_notes: input.notes || null,
  });
  rpcError(error);
  return data;
}

export async function rescheduleAppointment(
  appointmentId: string,
  startsAt: string,
  optionIds?: string[],
) {
  const { data, error } = await supabase.rpc("reschedule_appointment", {
    p_appointment_id: appointmentId,
    p_starts_at: startsAt,
    p_option_ids: optionIds || null,
  });
  rpcError(error);
  return data;
}

export async function cancelAppointment(appointmentId: string, reason?: string) {
  const { data, error } = await supabase.rpc("cancel_appointment", {
    p_appointment_id: appointmentId,
    p_reason: reason || null,
  });
  rpcError(error);
  return data;
}

export async function setAppointmentStatus(
  appointmentId: string,
  status: AppointmentStatus,
  note?: string,
) {
  const { data, error } = await supabase.rpc("set_appointment_status", {
    p_appointment_id: appointmentId,
    p_status: status,
    p_note: note || null,
  });
  rpcError(error);
  return data;
}

export async function getVisibleAppointments(): Promise<AppointmentView[]> {
  requireSupabaseConfiguration();
  const { data, error } = await supabase
    .from("appointments")
    .select(`
      id,
      business_id,
      branch_id,
      staff_id,
      service_id,
      customer_id,
      customer_name,
      customer_phone,
      customer_email,
      starts_at,
      ends_at,
      price_agorot,
      duration_minutes,
      option_snapshot,
      status,
      source,
      created_at,
      staff:staff_profiles(display_name),
      service:services(name)
    `)
    .order("starts_at", { ascending: true });
  throwIfError(error);

  return ((data || []) as any[]).map((row) => ({
    id: row.id,
    businessId: row.business_id,
    branchId: row.branch_id,
    staffId: row.staff_id,
    staffName: row.staff?.display_name || "",
    serviceId: row.service_id,
    serviceName: row.service?.name || "",
    customerId: row.customer_id,
    customerName: row.customer_name,
    customerPhone: row.customer_phone,
    customerEmail: row.customer_email || undefined,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    priceAgorot: row.price_agorot,
    durationMinutes: row.duration_minutes,
    optionIds: Array.isArray(row.option_snapshot)
      ? row.option_snapshot
          .map((option: any) => option?.id)
          .filter((id: unknown): id is string => typeof id === "string")
      : [],
    status: row.status,
    source: row.source,
    createdAt: row.created_at,
  }));
}

export function appointmentStartFromLocal(date: string, time: string) {
  return jerusalemLocalToUtc(date, time);
}
