import { MASTER_TOR_BRANCH_ID, MASTER_TOR_BUSINESS_ID } from "../lib/constants";
import {
  formatJerusalemDate,
  formatJerusalemTime,
  getJerusalemDateInputValue,
  getJerusalemTimeInputValue,
} from "../lib/datetime";
import { supabase } from "../lib/supabase";
import type { AppointmentStatus } from "../types/backend";
import { validateWorkingHours } from "../lib/staff-schedule";
import { clearCatalogCache, getLegacyServicesForStaff } from "./catalog";
import { throwIfError } from "./errors";

const dayNames = ["ראשון", "שני", "שלישי", "רביעי", "חמישי", "שישי", "שבת"];

const toLegacyStatus = (status: AppointmentStatus) =>
  status === "confirmed" || status === "in_progress"
    ? "approved"
    : status === "completed"
      ? "completed"
      : "pending";

export async function getAdminDashboardData(selectedStaffId?: string) {
  const [
    appointmentsResult,
    customersResult,
    staffResult,
    staffProfilesResult,
    hoursResult,
    timeOffResult,
  ] = await Promise.all([
    supabase
      .from("appointments")
      .select(`
        id,
        customer_id,
        customer_name,
        customer_phone,
        customer_email,
        staff_id,
        service_id,
        price_agorot,
        duration_minutes,
        starts_at,
        ends_at,
        status,
        created_at,
        staff:staff_profiles(display_name),
        service:services(name, category:service_categories(audience))
      `)
      .in("status", ["pending", "confirmed", "in_progress", "completed"])
      .order("starts_at", { ascending: true }),
    supabase
      .from("customers")
      .select("id, full_name, phone, email, is_vip, created_at")
      .eq("business_id", MASTER_TOR_BUSINESS_ID)
      .order("created_at", { ascending: false }),
    supabase.rpc("get_business_staff_management_roster", {
      p_business_id: MASTER_TOR_BUSINESS_ID,
    }),
    supabase
      .from("staff_profiles")
      .select("id, bio, avatar_url, gender, avatar_source")
      .eq("business_id", MASTER_TOR_BUSINESS_ID)
      .eq("is_active", true),
    supabase
      .from("staff_working_hours")
      .select("staff_id, weekday, starts_at, ends_at, is_active")
      .eq("branch_id", MASTER_TOR_BRANCH_ID)
      .order("weekday"),
    supabase
      .from("staff_time_off")
      .select("id, staff_id, starts_at, ends_at, kind, note, staff:staff_profiles(display_name)")
      .eq("branch_id", MASTER_TOR_BRANCH_ID)
      .order("starts_at"),
  ]);

  const adminResults = [
    ["appointments", appointmentsResult.error],
    ["customers", customersResult.error],
    ["staff", staffResult.error],
    ["staff_profiles", staffProfilesResult.error],
    ["working_hours", hoursResult.error],
    ["time_off", timeOffResult.error],
  ] as const;
  adminResults.forEach(([resource, error]) => {
    if (error) {
      console.error(
        `[MasterTor admin] Failed to load ${resource}: ${JSON.stringify({
          code: error.code,
          message: error.message,
          details: error.details,
        })}`,
      );
    }
    throwIfError(error);
  });

  const bookedAppointments = ((appointmentsResult.data || []) as any[]).map((row) => ({
    id: row.id,
    customerId: row.customer_id,
    customerName: row.customer_name,
    customerPhone: row.customer_phone,
    staffId: row.staff_id,
    staffName: row.staff?.display_name || "",
    serviceId: row.service_id,
    serviceName: row.service?.name || "",
    customerGender:
      row.service?.category?.audience === "male" ||
      row.service?.category?.audience === "female"
        ? row.service.category.audience
        : "unknown",
    price: row.price_agorot / 100,
    duration: row.duration_minutes,
    date: getJerusalemDateInputValue(row.starts_at),
    time: getJerusalemTimeInputValue(row.starts_at),
    status: toLegacyStatus(row.status),
    backendStatus: row.status,
    isWaitlist: false,
    warnDuplicity: false,
    createdAt: row.created_at,
  }));

  const blockedAppointments = ((timeOffResult.data || []) as any[]).map((row) => ({
    id: `block:${row.id}`,
    customerId: "",
    customerName:
      row.note ||
      (row.kind === "break"
        ? "הפסקה"
        : row.kind === "time_off"
          ? "חופשה"
          : "חסימת זמן"),
    customerPhone: "",
    staffId: row.staff_id,
    staffName: row.staff?.display_name || "",
    serviceId: "",
    serviceName: "זמן חסום ביומן",
    customerGender: "unknown",
    price: 0,
    duration: Math.max(
      5,
      Math.round(
        (new Date(row.ends_at).getTime() - new Date(row.starts_at).getTime()) / 60000,
      ),
    ),
    date: getJerusalemDateInputValue(row.starts_at),
    time: getJerusalemTimeInputValue(row.starts_at),
    status: "approved",
    backendStatus: "confirmed",
    isWaitlist: false,
    isDummy: true,
    warnDuplicity: false,
    createdAt: row.starts_at,
  }));

  const appointments = [...bookedAppointments, ...blockedAppointments].sort(
    (left, right) =>
      `${left.date}T${left.time}`.localeCompare(`${right.date}T${right.time}`),
  );

  const customers = ((customersResult.data || []) as any[]).map((row) => {
    const customerAppointments = appointments.filter(
      (appointment) => appointment.customerId === row.id,
    );
    const completed = customerAppointments.filter(
      (appointment) => appointment.status === "completed",
    );
    const lastVisit = completed.at(-1);
    const latestAppointment = customerAppointments.at(-1);
    const activeStaffIds = [
      ...new Set(
        customerAppointments
          .filter((appointment) =>
            ["pending", "confirmed", "in_progress"].includes(appointment.backendStatus),
          )
          .map((appointment) => appointment.staffId),
      ),
    ];
    return {
      id: row.id,
      fullName: row.full_name,
      phone: row.phone,
      email: row.email || "",
      isVip: row.is_vip,
      createdAt: row.created_at,
      bookingsCount: completed.length,
      totalSpent: `₪${completed.reduce((sum, appointment) => sum + appointment.price, 0)}`,
      lastVisit: lastVisit ? formatJerusalemDate(`${lastVisit.date}T12:00:00Z`) : "—",
      gender: latestAppointment?.customerGender || "unknown",
      activeStaffIds,
    };
  });

  const profileDetails = new Map(
    ((staffProfilesResult.data || []) as any[]).map((row) => [row.id, row]),
  );
  const staff = ((staffResult.data || []) as any[]).map((row) => {
    const details = profileDetails.get(row.id) as any;
    return {
      id: row.id,
      name: row.display_name,
      role:
        row.role === "owner"
          ? "SUPER_ADMIN"
          : row.role === "manager"
            ? "admin"
            : "staff",
      accessCode: "••••••",
      accountLinked: row.account_linked,
      bio: details?.bio || "",
      avatarUrl: details?.avatar_url || undefined,
      gender: details?.gender || undefined,
      avatarSource: details?.avatar_source || undefined,
      isActive: row.is_active,
      isBookable: row.is_bookable,
    };
  });

  const staffHours: Record<string, any[]> = {};
  for (const member of staff) {
    staffHours[member.id] = dayNames.map((dayName, dayIndex) => {
      const matching = (hoursResult.data || []).find(
        (row: any) => row.staff_id === member.id && row.weekday === dayIndex,
      ) as any;
      return {
        dayIndex,
        dayName,
        enabled: Boolean(matching?.is_active),
        startTime: matching?.starts_at?.slice(0, 5) || "09:00",
        endTime: matching?.ends_at?.slice(0, 5) || (dayIndex === 5 ? "14:00" : "18:00"),
      };
    });
  }

  const now = new Date();
  const currentMonth = now.getMonth();
  const currentYear = now.getFullYear();
  const completedThisMonth = appointments.filter((appointment) => {
    const date = new Date(`${appointment.date}T12:00:00`);
    return (
      appointment.status === "completed" &&
      date.getMonth() === currentMonth &&
      date.getFullYear() === currentYear
    );
  });
  const activeAppointments = bookedAppointments.filter(
    (appointment) => appointment.status === "approved" || appointment.status === "completed",
  );
  const today = getJerusalemDateInputValue(new Date().toISOString());

  return {
    kpis: {
      incomeMonth: `₪${completedThisMonth.reduce((sum, appointment) => sum + appointment.price, 0)}`,
      approvalRate: bookedAppointments.length
        ? `${Math.round((activeAppointments.length / bookedAppointments.length) * 100)}%`
        : "100%",
      appointmentsToday: bookedAppointments.filter(
        (appointment) => appointment.date === today,
      ).length,
      newCustomersMonth: customers.filter((customer) => {
        const created = new Date(customer.createdAt);
        return created.getMonth() === currentMonth && created.getFullYear() === currentYear;
      }).length,
    },
    appointments,
    customers,
    staff,
    staffHours,
    services: selectedStaffId
      ? await getLegacyServicesForStaff(selectedStaffId, true)
      : null,
  };
}

export async function saveStaffHours(staffId: string, hours: any[]) {
  if (!staffId) throw new Error("staff_required");
  validateWorkingHours(hours);

  const enabledRows = hours
    .filter((day) => day.enabled)
    .map((day) => ({
      staff_id: staffId,
      branch_id: MASTER_TOR_BRANCH_ID,
      weekday: day.dayIndex,
      starts_at: day.startTime,
      ends_at: day.endTime,
      is_active: true,
    }));
  const disabledDays = hours.filter((day) => !day.enabled).map((day) => day.dayIndex);

  if (enabledRows.length) {
    const { error } = await supabase
      .from("staff_working_hours")
      .upsert(enabledRows, { onConflict: "staff_id,branch_id,weekday" });
    throwIfError(error);
  }

  if (disabledDays.length) {
    const { error } = await supabase
      .from("staff_working_hours")
      .delete()
      .eq("staff_id", staffId)
      .eq("branch_id", MASTER_TOR_BRANCH_ID)
      .in("weekday", disabledDays);
    throwIfError(error);
  }

  clearCatalogCache();
}

export async function toggleCustomerVip(customerId: string, currentValue: boolean) {
  const { error } = await supabase
    .from("customers")
    .update({ is_vip: !currentValue })
    .eq("id", customerId);
  throwIfError(error);
}

export async function saveService(input: {
  id?: string;
  category: "male" | "female";
  name: string;
  price: number;
  duration: number;
  description?: string;
  staffId: string;
}) {
  const { data: category, error: categoryError } = await supabase
    .from("service_categories")
    .select("id")
    .eq("business_id", MASTER_TOR_BUSINESS_ID)
    .eq("audience", input.category)
    .single();
  throwIfError(categoryError);

  const values = {
    business_id: MASTER_TOR_BUSINESS_ID,
    category_id: category.id,
    name: input.name.trim(),
    description: input.description?.trim() || null,
    price_agorot: Math.round(input.price * 100),
    duration_minutes: input.duration,
    is_active: true,
  };

  if (input.id) {
    const { error: assignmentError } = await supabase
      .from("staff_services")
      .upsert(
        {
          staff_id: input.staffId,
          service_id: input.id,
          price_override_agorot: values.price_agorot,
          duration_override_minutes: values.duration_minutes,
          is_active: true,
        },
        { onConflict: "staff_id,service_id" },
      );
    throwIfError(assignmentError);
    clearCatalogCache();
    return input.id;
  }

  const serviceResult = await supabase
    .from("services")
    .insert(values)
    .select("id")
    .single();
  throwIfError(serviceResult.error);

  const { error: assignmentError } = await supabase
    .from("staff_services")
    .upsert(
      {
        staff_id: input.staffId,
        service_id: serviceResult.data.id,
        is_active: true,
      },
      { onConflict: "staff_id,service_id" },
    );
  throwIfError(assignmentError);
  clearCatalogCache();
  return serviceResult.data.id;
}

export async function removeServiceFromStaff(staffId: string, serviceId: string) {
  const { error } = await supabase
    .from("staff_services")
    .update({ is_active: false })
    .eq("staff_id", staffId)
    .eq("service_id", serviceId);
  throwIfError(error);
  clearCatalogCache();
}

export async function createStaff(input: { name: string; serviceIds: string[] }) {
  const { data, error } = await supabase
    .from("staff_profiles")
    .insert({
      business_id: MASTER_TOR_BUSINESS_ID,
      display_name: input.name.trim(),
      is_active: true,
      is_bookable: true,
    })
    .select("id")
    .single();
  throwIfError(error);

  if (input.serviceIds.length) {
    const { error: assignmentError } = await supabase.from("staff_services").insert(
      input.serviceIds.map((serviceId) => ({
        staff_id: data.id,
        service_id: serviceId,
        is_active: true,
      })),
    );
    throwIfError(assignmentError);
  }
  clearCatalogCache();
  return data.id;
}

export async function inviteStaff(input: {
  name: string;
  role: "owner" | "manager" | "staff";
  pin: string;
  gender: "male" | "female";
  bio?: string;
}) {
  const { data, error } = await supabase.functions.invoke("invite-staff", {
    body: {
      businessId: MASTER_TOR_BUSINESS_ID,
      branchId: MASTER_TOR_BRANCH_ID,
      ...input,
    },
  });
  if (error) {
    const context = await error.context?.json?.().catch(() => null);
    throw new Error(context?.error || error.message || "staff_invite_failed");
  }

  if (!data?.ok) {
    throw new Error(data?.error || "staff_invite_failed");
  }

  clearCatalogCache();
  return {
    staffId: data.staffId as string,
    avatarPoolExhausted: Boolean(data.avatarPoolExhausted),
  };
}

export async function updateStaff(input: {
  staffId: string;
  name: string;
  gender?: "male" | "female";
  bio?: string;
}) {
  const { data, error } = await supabase.rpc("update_staff_profile_details", {
    p_staff_id: input.staffId,
    p_name: input.name.trim(),
    p_gender: input.gender || null,
    p_bio: input.bio?.trim() || null,
  });
  throwIfError(error);
  clearCatalogCache();
  return {
    avatarPoolExhausted: Boolean(
      (data as { avatarPoolExhausted?: boolean } | null)?.avatarPoolExhausted,
    ),
  };
}

export async function getStaffDeactivationPreview(staffId: string) {
  const { data, error } = await supabase.rpc("get_staff_deactivation_preview", {
    p_staff_id: staffId,
  });
  throwIfError(error);
  return {
    futureAppointments: Number(
      (data as { futureAppointments?: number } | null)?.futureAppointments || 0,
    ),
  };
}

export async function deactivateStaff(staffId: string) {
  const { data, error } = await supabase.rpc("deactivate_staff_safely", {
    p_staff_id: staffId,
  });
  throwIfError(error);
  clearCatalogCache();
  return {
    futureAppointments: Number(
      (data as { futureAppointments?: number } | null)?.futureAppointments || 0,
    ),
  };
}

export async function createStaffBlock(input: {
  staffId: string;
  startsAt: string;
  endsAt: string;
  kind: "break" | "time_off" | "manual_block";
  note?: string;
}) {
  const { error } = await supabase.from("staff_time_off").insert({
    staff_id: input.staffId,
    branch_id: MASTER_TOR_BRANCH_ID,
    starts_at: input.startsAt,
    ends_at: input.endsAt,
    kind: input.kind,
    note: input.note || null,
  });
  throwIfError(error);
}

export async function deleteStaffBlock(blockId: string) {
  const { error } = await supabase
    .from("staff_time_off")
    .delete()
    .eq("id", blockId);
  throwIfError(error);
}
