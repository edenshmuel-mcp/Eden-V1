import { MASTER_TOR_BRANCH_ID, MASTER_TOR_BUSINESS_ID } from "../lib/constants";
import { requireSupabaseConfiguration, supabase } from "../lib/supabase";
import type {
  BookingCatalog,
  BookingOption,
  BookingService,
  BookingStaff,
  BookingStaffService,
} from "../types/backend";
import { getEffectiveServicesForStaff } from "../lib/staff-services";
import { throwIfError } from "./errors";

type StaffRow = {
  id: string;
  display_name: string;
  bio: string | null;
  avatar_url: string | null;
};

type WorkingHoursRow = {
  staff_id: string;
  weekday: number;
};

type StaffServiceRow = {
  staff_id: string;
  service_id: string;
  price_override_agorot: number | null;
  duration_override_minutes: number | null;
};

type ServiceRow = {
  id: string;
  category_id: string;
  name: string;
  description: string | null;
  price_agorot: number;
  duration_minutes: number;
};

type CategoryRow = {
  id: string;
  audience: "male" | "female" | "combined";
};

type GroupRow = {
  id: string;
  service_id: string;
  slug: string;
};

type OptionRow = {
  id: string;
  group_id: string;
  name: string;
  slug: string;
  price_delta_agorot: number;
  duration_delta_minutes: number;
};

let catalogCache: BookingCatalog | null = null;

export async function getBookingCatalog(forceRefresh = false): Promise<BookingCatalog> {
  requireSupabaseConfiguration();
  if (catalogCache && !forceRefresh) return catalogCache;

  const [
    businessResult,
    branchResult,
    staffResult,
    categoriesResult,
    servicesResult,
    staffServicesResult,
    workingHoursResult,
    groupsResult,
    optionsResult,
  ] = await Promise.all([
    supabase
      .from("businesses")
      .select("id, name, phone, address")
      .eq("id", MASTER_TOR_BUSINESS_ID)
      .single(),
    supabase
      .from("branches")
      .select("id, name, phone, address, timezone")
      .eq("id", MASTER_TOR_BRANCH_ID)
      .single(),
    supabase
      .from("staff_profiles")
      .select("id, display_name, bio, avatar_url")
      .eq("business_id", MASTER_TOR_BUSINESS_ID)
      .eq("is_active", true)
      .eq("is_bookable", true)
      .order("sort_order"),
    supabase
      .from("service_categories")
      .select("id, audience")
      .eq("business_id", MASTER_TOR_BUSINESS_ID)
      .eq("is_active", true),
    supabase
      .from("services")
      .select("id, category_id, name, description, price_agorot, duration_minutes")
      .eq("business_id", MASTER_TOR_BUSINESS_ID)
      .eq("is_active", true)
      .order("sort_order"),
    supabase
      .from("staff_services")
      .select(
        "staff_id, service_id, price_override_agorot, duration_override_minutes",
      )
      .eq("is_active", true),
    supabase
      .from("staff_working_hours")
      .select("staff_id, weekday")
      .eq("branch_id", MASTER_TOR_BRANCH_ID)
      .eq("is_active", true)
      .order("weekday"),
    supabase
      .from("service_option_groups")
      .select("id, service_id, slug")
      .order("sort_order"),
    supabase
      .from("service_options")
      .select("id, group_id, name, slug, price_delta_agorot, duration_delta_minutes")
      .eq("is_active", true)
      .order("sort_order"),
  ]);

  [
    businessResult.error,
    branchResult.error,
    staffResult.error,
    categoriesResult.error,
    servicesResult.error,
    staffServicesResult.error,
    workingHoursResult.error,
    groupsResult.error,
    optionsResult.error,
  ].forEach(throwIfError);

  const categories = (categoriesResult.data || []) as CategoryRow[];
  const groups = (groupsResult.data || []) as GroupRow[];
  const options = (optionsResult.data || []) as OptionRow[];
  const categoryById = new Map(categories.map((category) => [category.id, category]));
  const groupById = new Map(groups.map((group) => [group.id, group]));

  const mappedOptions: BookingOption[] = options.flatMap((option) => {
    const group = groupById.get(option.group_id);
    if (!group) return [];
    return [{
      id: option.id,
      groupId: group.id,
      groupSlug: group.slug,
      name: option.name,
      slug: option.slug,
      priceDeltaAgorot: option.price_delta_agorot,
      durationDeltaMinutes: option.duration_delta_minutes,
    }];
  });

  const services: BookingService[] = ((servicesResult.data || []) as ServiceRow[]).map(
    (service) => ({
      id: service.id,
      categoryId: service.category_id,
      categoryAudience: categoryById.get(service.category_id)?.audience || "combined",
      name: service.name,
      description: service.description || undefined,
      priceAgorot: service.price_agorot,
      durationMinutes: service.duration_minutes,
      options: mappedOptions.filter((option) => {
        const group = groupById.get(option.groupId);
        return group?.service_id === service.id;
      }),
    }),
  );

  const workingWeekdaysByStaff: Record<string, number[]> = {};
  for (const row of (workingHoursResult.data || []) as WorkingHoursRow[]) {
    workingWeekdaysByStaff[row.staff_id] ||= [];
    if (!workingWeekdaysByStaff[row.staff_id].includes(row.weekday)) {
      workingWeekdaysByStaff[row.staff_id].push(row.weekday);
    }
  }

  const staff: BookingStaff[] = ((staffResult.data || []) as StaffRow[]).map((row) => ({
    id: row.id,
    name: row.display_name,
    bio: row.bio || undefined,
    avatarUrl: row.avatar_url || undefined,
    workingWeekdays: workingWeekdaysByStaff[row.id] || [],
  }));

  const staffServiceIds: Record<string, string[]> = {};
  const staffServices: Record<string, BookingStaffService[]> = {};
  for (const row of (staffServicesResult.data || []) as StaffServiceRow[]) {
    staffServiceIds[row.staff_id] ||= [];
    staffServiceIds[row.staff_id].push(row.service_id);
    staffServices[row.staff_id] ||= [];
    staffServices[row.staff_id].push({
      serviceId: row.service_id,
      priceOverrideAgorot: row.price_override_agorot,
      durationOverrideMinutes: row.duration_override_minutes,
    });
  }

  const business = businessResult.data as {
    id: string;
    name: string;
    phone: string | null;
    address: string | null;
  };
  const branch = branchResult.data as {
    id: string;
    name: string;
    phone: string | null;
    address: string | null;
    timezone: string;
  };

  catalogCache = {
    business: {
      id: business.id,
      name: business.name,
      phone: business.phone || "",
      address: business.address || "",
    },
    branch: {
      id: branch.id,
      name: branch.name,
      phone: branch.phone || business.phone || "",
      address: branch.address || business.address || "",
      timezone: branch.timezone,
    },
    staff,
    services,
    staffServiceIds,
    staffServices,
  };

  return catalogCache;
}

export function clearCatalogCache() {
  catalogCache = null;
}

export function getServicesForStaff(catalog: BookingCatalog, staffId: string) {
  return getEffectiveServicesForStaff(
    catalog.services,
    catalog.staffServices[staffId] || [],
  );
}

export async function getLegacyServicesForStaff(
  staffId: string,
  forceRefresh = false,
) {
  const catalog = await getBookingCatalog(forceRefresh);
  const services = getServicesForStaff(catalog, staffId);

  return {
    maleServices: services
      .filter((service) => service.categoryAudience === "male")
      .map((service) => ({
        id: service.id,
        name: service.name,
        price: `₪${service.priceAgorot / 100}`,
        duration: `${service.durationMinutes} דק׳`,
        desc: service.description || "",
        optionIds: [] as string[],
      })),
    femaleServiceTypesList: services
      .filter((service) => service.categoryAudience === "female")
      .map((service) => ({
        id: service.id,
        name: service.name,
        priceBase: service.priceAgorot / 100,
        durationBase: service.durationMinutes,
        desc: service.description || "",
        hairTypeOptions: service.options.filter(
          (option) => option.groupSlug === "hair-type",
        ),
        hairLengthOptions: service.options.filter(
          (option) => option.groupSlug === "hair-length",
        ),
      })),
    categories: {
      male: services.some((service) => service.categoryAudience === "male"),
      female: services.some((service) => service.categoryAudience === "female"),
      combined: services.some((service) => service.categoryAudience === "combined"),
    },
  };
}
