create extension if not exists btree_gist;
create extension if not exists pgcrypto;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create type public.business_role as enum ('owner', 'manager', 'staff');
create type public.appointment_status as enum (
  'pending',
  'confirmed',
  'in_progress',
  'completed',
  'cancelled',
  'no_show'
);
create type public.staff_time_off_kind as enum ('break', 'time_off', 'manual_block');
create type public.appointment_source as enum ('authenticated', 'guest', 'admin');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  phone text,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.businesses (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  phone text,
  email text,
  address text,
  timezone text not null default 'Asia/Jerusalem',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint businesses_timezone_check check (timezone = 'Asia/Jerusalem')
);

create table public.branches (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  name text not null,
  phone text,
  email text,
  address text,
  timezone text not null default 'Asia/Jerusalem',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (business_id, name),
  constraint branches_timezone_check check (timezone = 'Asia/Jerusalem')
);

create table public.business_memberships (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.business_role not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (business_id, user_id)
);

create table public.staff_profiles (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  display_name text not null,
  bio text,
  avatar_url text,
  is_active boolean not null default true,
  is_bookable boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (business_id, user_id)
);

create table private.staff_pin_credentials (
  user_id uuid primary key references auth.users(id) on delete cascade,
  pin_hash text not null,
  updated_at timestamptz not null default now()
);

create table public.service_categories (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  name text not null,
  slug text not null,
  audience text not null default 'combined',
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (business_id, slug),
  constraint service_categories_audience_check
    check (audience in ('male', 'female', 'combined'))
);

create table public.services (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  category_id uuid not null references public.service_categories(id) on delete restrict,
  name text not null,
  description text,
  price_agorot integer not null,
  duration_minutes integer not null,
  buffer_before_minutes integer not null default 0,
  buffer_after_minutes integer not null default 0,
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint services_price_check check (price_agorot >= 0),
  constraint services_duration_check check (duration_minutes between 5 and 720),
  constraint services_buffer_check check (
    buffer_before_minutes between 0 and 180
    and buffer_after_minutes between 0 and 180
  )
);

create table public.service_option_groups (
  id uuid primary key default gen_random_uuid(),
  service_id uuid not null references public.services(id) on delete cascade,
  name text not null,
  slug text not null,
  is_required boolean not null default false,
  min_selected integer not null default 0,
  max_selected integer not null default 1,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (service_id, slug),
  constraint service_option_groups_selection_check check (
    min_selected >= 0 and max_selected >= min_selected and max_selected <= 10
  )
);

create table public.service_options (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.service_option_groups(id) on delete cascade,
  name text not null,
  slug text not null,
  price_delta_agorot integer not null default 0,
  duration_delta_minutes integer not null default 0,
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (group_id, slug),
  constraint service_options_duration_check check (duration_delta_minutes between -600 and 600)
);

create table public.staff_services (
  id uuid primary key default gen_random_uuid(),
  staff_id uuid not null references public.staff_profiles(id) on delete cascade,
  service_id uuid not null references public.services(id) on delete cascade,
  price_override_agorot integer,
  duration_override_minutes integer,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (staff_id, service_id),
  constraint staff_services_price_check
    check (price_override_agorot is null or price_override_agorot >= 0),
  constraint staff_services_duration_check
    check (duration_override_minutes is null or duration_override_minutes between 5 and 720)
);

create table public.booking_settings (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null unique references public.branches(id) on delete cascade,
  timezone text not null default 'Asia/Jerusalem',
  slot_interval_minutes integer not null default 30,
  min_advance_minutes integer not null default 60,
  max_advance_days integer not null default 60,
  cancellation_notice_hours integer not null default 12,
  allow_guest_booking boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint booking_settings_timezone_check check (timezone = 'Asia/Jerusalem'),
  constraint booking_settings_slot_interval_check check (slot_interval_minutes between 5 and 120),
  constraint booking_settings_min_advance_check check (min_advance_minutes between 0 and 10080),
  constraint booking_settings_max_advance_check check (max_advance_days between 1 and 365)
);

create table public.staff_working_hours (
  id uuid primary key default gen_random_uuid(),
  staff_id uuid not null references public.staff_profiles(id) on delete cascade,
  branch_id uuid not null references public.branches(id) on delete cascade,
  weekday smallint not null,
  starts_at time not null,
  ends_at time not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (staff_id, branch_id, weekday),
  constraint staff_working_hours_weekday_check check (weekday between 0 and 6),
  constraint staff_working_hours_range_check check (ends_at > starts_at)
);

create table public.staff_time_off (
  id uuid primary key default gen_random_uuid(),
  staff_id uuid not null references public.staff_profiles(id) on delete cascade,
  branch_id uuid not null references public.branches(id) on delete cascade,
  kind public.staff_time_off_kind not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  note text,
  created_by uuid default auth.uid() references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint staff_time_off_range_check check (ends_at > starts_at)
);

create table public.customers (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  full_name text not null,
  phone text not null,
  normalized_phone text not null,
  email text,
  is_vip boolean not null default false,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint customers_normalized_phone_check check (normalized_phone ~ '^972[0-9]{8,9}$')
);

create unique index customers_business_phone_uidx
  on public.customers (business_id, normalized_phone);
create unique index customers_business_user_uidx
  on public.customers (business_id, user_id)
  where user_id is not null;

create table public.appointments (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  branch_id uuid not null references public.branches(id) on delete restrict,
  staff_id uuid not null references public.staff_profiles(id) on delete restrict,
  service_id uuid not null references public.services(id) on delete restrict,
  customer_id uuid not null references public.customers(id) on delete restrict,
  created_by uuid references auth.users(id) on delete set null,
  source public.appointment_source not null,
  status public.appointment_status not null default 'confirmed',
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  booking_range tstzrange generated always as (tstzrange(starts_at, ends_at, '[)')) stored,
  price_agorot integer not null,
  duration_minutes integer not null,
  option_snapshot jsonb not null default '[]'::jsonb,
  customer_name text not null,
  customer_phone text not null,
  customer_email text,
  notes text,
  cancelled_at timestamptz,
  cancelled_by uuid references auth.users(id) on delete set null,
  cancellation_reason text,
  external_calendar_event_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint appointments_range_check check (ends_at > starts_at),
  constraint appointments_price_check check (price_agorot >= 0),
  constraint appointments_duration_check check (duration_minutes between 5 and 720),
  constraint appointments_option_snapshot_check check (jsonb_typeof(option_snapshot) = 'array')
);

alter table public.appointments
  add constraint appointments_no_staff_overlap
  exclude using gist (
    staff_id with =,
    booking_range with &&
  )
  where (status in ('pending', 'confirmed', 'in_progress'));

create table public.appointment_status_history (
  id bigint generated always as identity primary key,
  appointment_id uuid not null references public.appointments(id) on delete cascade,
  from_status public.appointment_status,
  to_status public.appointment_status not null,
  changed_by uuid references auth.users(id) on delete set null,
  note text,
  created_at timestamptz not null default now()
);

alter table public.staff_time_off
  add constraint staff_time_off_no_overlap
  exclude using gist (
    staff_id with =,
    tstzrange(starts_at, ends_at, '[)') with &&
  );

create or replace function private.prevent_time_off_appointment_overlap()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(hashtextextended(new.staff_id::text, 0));

  if exists (
    select 1
    from public.appointments appointment
    where appointment.staff_id = new.staff_id
      and appointment.status in ('pending', 'confirmed', 'in_progress')
      and appointment.booking_range
        && tstzrange(new.starts_at, new.ends_at, '[)')
  ) then
    raise exception using errcode = 'P0001', message = 'block_overlaps_appointment';
  end if;

  if exists (
    select 1
    from public.staff_time_off time_off
    where time_off.staff_id = new.staff_id
      and tstzrange(time_off.starts_at, time_off.ends_at, '[)')
        && tstzrange(new.starts_at, new.ends_at, '[)')
      and (tg_op = 'INSERT' or time_off.id <> old.id)
  ) then
    raise exception using errcode = 'P0001', message = 'staff_unavailable';
  end if;

  return new;
end;
$$;

create trigger staff_time_off_prevent_appointment_overlap
  before insert or update of staff_id, starts_at, ends_at
  on public.staff_time_off
  for each row execute function private.prevent_time_off_appointment_overlap();

create index business_memberships_user_idx
  on public.business_memberships (user_id, business_id)
  where is_active;
create index staff_profiles_business_active_idx
  on public.staff_profiles (business_id, is_bookable, sort_order)
  where is_active;
create index services_business_category_idx
  on public.services (business_id, category_id, sort_order)
  where is_active;
create index staff_services_staff_active_idx
  on public.staff_services (staff_id, service_id)
  where is_active;
create index staff_working_hours_lookup_idx
  on public.staff_working_hours (staff_id, branch_id, weekday)
  where is_active;
create index staff_time_off_lookup_idx
  on public.staff_time_off using gist (staff_id, tstzrange(starts_at, ends_at, '[)'));
create index appointments_customer_start_idx
  on public.appointments (customer_id, starts_at desc);
create index appointments_staff_start_idx
  on public.appointments (staff_id, starts_at);
create index appointments_branch_start_idx
  on public.appointments (branch_id, starts_at);
create index appointment_status_history_appointment_idx
  on public.appointment_status_history (appointment_id, created_at desc);

create or replace function private.set_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

do $$
declare
  table_name text;
begin
  foreach table_name in array array[
    'profiles',
    'businesses',
    'branches',
    'business_memberships',
    'staff_profiles',
    'service_categories',
    'services',
    'service_option_groups',
    'service_options',
    'staff_services',
    'booking_settings',
    'staff_working_hours',
    'staff_time_off',
    'customers',
    'appointments'
  ]
  loop
    execute format(
      'create trigger %I_set_updated_at before update on public.%I for each row execute function private.set_updated_at()',
      table_name,
      table_name
    );
  end loop;
end;
$$;

create or replace function private.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_business_id uuid;
begin
  insert into public.profiles (id, full_name, phone)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    new.raw_user_meta_data ->> 'phone'
  )
  on conflict (id) do nothing;

  if lower(coalesce(new.email, '')) = 'nadavb234@gmail.com' then
    select id
    into target_business_id
    from public.businesses
    where slug = 'mastertor'
    limit 1;

    if target_business_id is not null then
      insert into public.business_memberships (business_id, user_id, role)
      values (target_business_id, new.id, 'owner')
      on conflict (business_id, user_id)
      do update set role = excluded.role, is_active = true;
    end if;
  end if;

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_auth_user();

create or replace function private.log_appointment_status()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' or new.status is distinct from old.status then
    insert into public.appointment_status_history (
      appointment_id,
      from_status,
      to_status,
      changed_by
    )
    values (
      new.id,
      case when tg_op = 'UPDATE' then old.status else null end,
      new.status,
      (select auth.uid())
    );
  end if;
  return new;
end;
$$;

create trigger appointments_log_status
  after insert or update of status on public.appointments
  for each row execute function private.log_appointment_status();
