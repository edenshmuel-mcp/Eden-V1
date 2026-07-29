create or replace function private.normalize_phone(p_phone text)
returns text
language plpgsql
immutable
strict
set search_path = ''
as $$
declare
  digits text := regexp_replace(p_phone, '[^0-9]', '', 'g');
  normalized text;
begin
  if digits like '00972%' then
    normalized := '972' || substring(digits from 6);
  elsif digits like '972%' then
    normalized := digits;
  elsif digits like '0%' then
    normalized := '972' || substring(digits from 2);
  else
    normalized := digits;
  end if;

  if normalized !~ '^972[0-9]{8,9}$' then
    raise exception using errcode = 'P0001', message = 'invalid_phone';
  end if;

  return normalized;
end;
$$;

create or replace function private.has_business_role(
  p_business_id uuid,
  p_roles public.business_role[]
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.business_memberships membership
    where membership.business_id = p_business_id
      and membership.user_id = (select auth.uid())
      and membership.is_active
      and membership.role = any (p_roles)
  );
$$;

create or replace function private.staff_id_for_user(p_business_id uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select staff.id
  from public.staff_profiles staff
  where staff.business_id = p_business_id
    and staff.user_id = (select auth.uid())
    and staff.is_active
  limit 1;
$$;

create or replace function public.get_my_staff_id(p_business_id uuid)
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null then
    raise exception using errcode = 'P0001', message = 'session_expired';
  end if;

  return private.staff_id_for_user(p_business_id);
end;
$$;

create or replace function public.get_business_staff_roster(p_business_id uuid)
returns table (
  id uuid,
  display_name text,
  role public.business_role,
  account_linked boolean,
  sort_order integer
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_is_management boolean;
begin
  if (select auth.uid()) is null then
    raise exception using errcode = 'P0001', message = 'session_expired';
  end if;

  v_is_management := private.has_business_role(
    p_business_id,
    array['owner', 'manager']::public.business_role[]
  );

  if not v_is_management and not private.has_business_role(
    p_business_id,
    array['staff']::public.business_role[]
  ) then
    raise exception using errcode = 'P0001', message = 'permission_denied';
  end if;

  return query
  select
    staff.id,
    staff.display_name,
    coalesce(membership.role, 'staff'::public.business_role),
    staff.user_id is not null,
    staff.sort_order
  from public.staff_profiles staff
  left join public.business_memberships membership
    on membership.business_id = staff.business_id
   and membership.user_id = staff.user_id
   and membership.is_active
  where staff.business_id = p_business_id
    and staff.is_active
    and (v_is_management or staff.user_id = (select auth.uid()))
  order by staff.sort_order, staff.created_at;
end;
$$;

create or replace function private.can_view_customer(p_customer_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.customers customer
    where customer.id = p_customer_id
      and (
        customer.user_id = (select auth.uid())
        or private.has_business_role(
          customer.business_id,
          array['owner', 'manager']::public.business_role[]
        )
        or exists (
          select 1
          from public.appointments appointment
          join public.staff_profiles staff on staff.id = appointment.staff_id
          where appointment.customer_id = customer.id
            and staff.user_id = (select auth.uid())
            and private.has_business_role(
              customer.business_id,
              array['owner', 'manager', 'staff']::public.business_role[]
            )
        )
      )
  );
$$;

create or replace function private.can_view_appointment(p_appointment_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.appointments appointment
    join public.customers customer on customer.id = appointment.customer_id
    join public.staff_profiles staff on staff.id = appointment.staff_id
    where appointment.id = p_appointment_id
      and (
        private.has_business_role(
          appointment.business_id,
          array['owner', 'manager']::public.business_role[]
        )
        or (
          staff.user_id = (select auth.uid())
          and private.has_business_role(
            appointment.business_id,
            array['owner', 'manager', 'staff']::public.business_role[]
          )
        )
        or customer.user_id = (select auth.uid())
      )
  );
$$;

create or replace function private.calculate_service_quote(
  p_staff_id uuid,
  p_service_id uuid,
  p_option_ids uuid[] default '{}'::uuid[]
)
returns table (
  business_id uuid,
  price_agorot integer,
  duration_minutes integer,
  option_snapshot jsonb
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  base_price integer;
  base_duration integer;
  expected_option_count integer;
  actual_option_count integer;
  invalid_group_exists boolean;
begin
  select
    service.business_id,
    coalesce(staff_service.price_override_agorot, service.price_agorot),
    coalesce(staff_service.duration_override_minutes, service.duration_minutes)
  into business_id, base_price, base_duration
  from public.staff_services staff_service
  join public.staff_profiles staff
    on staff.id = staff_service.staff_id
   and staff.is_active
   and staff.is_bookable
  join public.services service
    on service.id = staff_service.service_id
   and service.is_active
  where staff_service.staff_id = p_staff_id
    and staff_service.service_id = p_service_id
    and staff_service.is_active
    and staff.business_id = service.business_id;

  if business_id is null then
    raise exception using errcode = 'P0001', message = 'service_not_available_for_staff';
  end if;

  expected_option_count := coalesce(cardinality(p_option_ids), 0);

  select count(*)
  into actual_option_count
  from public.service_options option_item
  join public.service_option_groups option_group
    on option_group.id = option_item.group_id
  where option_item.id = any (coalesce(p_option_ids, '{}'::uuid[]))
    and option_item.is_active
    and option_group.service_id = p_service_id;

  if actual_option_count <> expected_option_count then
    raise exception using errcode = 'P0001', message = 'invalid_service_options';
  end if;

  select exists (
    select 1
    from public.service_option_groups option_group
    where option_group.service_id = p_service_id
      and (
        (
          select count(*)
          from public.service_options option_item
          where option_item.group_id = option_group.id
            and option_item.id = any (coalesce(p_option_ids, '{}'::uuid[]))
        ) < option_group.min_selected
        or
        (
          select count(*)
          from public.service_options option_item
          where option_item.group_id = option_group.id
            and option_item.id = any (coalesce(p_option_ids, '{}'::uuid[]))
        ) > option_group.max_selected
      )
  )
  into invalid_group_exists;

  if invalid_group_exists then
    raise exception using errcode = 'P0001', message = 'invalid_service_options';
  end if;

  select
    base_price + coalesce(sum(option_item.price_delta_agorot), 0),
    base_duration + coalesce(sum(option_item.duration_delta_minutes), 0),
    coalesce(
      jsonb_agg(
        jsonb_build_object(
          'id', option_item.id,
          'groupId', option_group.id,
          'groupName', option_group.name,
          'name', option_item.name,
          'priceDeltaAgorot', option_item.price_delta_agorot,
          'durationDeltaMinutes', option_item.duration_delta_minutes
        )
        order by option_group.sort_order, option_item.sort_order
      ) filter (where option_item.id is not null),
      '[]'::jsonb
    )
  into price_agorot, duration_minutes, option_snapshot
  from public.service_options option_item
  join public.service_option_groups option_group
    on option_group.id = option_item.group_id
  where option_item.id = any (coalesce(p_option_ids, '{}'::uuid[]));

  price_agorot := coalesce(price_agorot, base_price);
  duration_minutes := coalesce(duration_minutes, base_duration);
  option_snapshot := coalesce(option_snapshot, '[]'::jsonb);

  if price_agorot < 0 or duration_minutes < 5 then
    raise exception using errcode = 'P0001', message = 'invalid_service_quote';
  end if;

  return next;
end;
$$;

create or replace function private.assert_slot_available(
  p_branch_id uuid,
  p_staff_id uuid,
  p_starts_at timestamptz,
  p_ends_at timestamptz,
  p_exclude_appointment_id uuid default null,
  p_enforce_customer_window boolean default true
)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  local_timezone text;
  local_start timestamp;
  local_end timestamp;
  local_weekday integer;
  settings_row public.booking_settings%rowtype;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_staff_id::text, 0));

  if p_ends_at <= p_starts_at then
    raise exception using errcode = 'P0001', message = 'invalid_appointment_range';
  end if;

  select settings.*
  into settings_row
  from public.booking_settings settings
  where settings.branch_id = p_branch_id;

  if settings_row.id is null then
    raise exception using errcode = 'P0001', message = 'booking_settings_missing';
  end if;

  local_timezone := settings_row.timezone;
  local_start := timezone(local_timezone, p_starts_at);
  local_end := timezone(local_timezone, p_ends_at);
  local_weekday := extract(dow from local_start)::integer;

  if local_start::date <> local_end::date then
    raise exception using errcode = 'P0001', message = 'outside_working_hours';
  end if;

  if p_starts_at < now() then
    raise exception using errcode = 'P0001', message = 'appointment_in_past';
  end if;

  if p_enforce_customer_window then
    if p_starts_at < now() + make_interval(mins => settings_row.min_advance_minutes) then
      raise exception using errcode = 'P0001', message = 'minimum_advance_not_met';
    end if;

    if local_start::date > timezone(local_timezone, now())::date + settings_row.max_advance_days then
      raise exception using errcode = 'P0001', message = 'maximum_advance_exceeded';
    end if;
  end if;

  if not exists (
    select 1
    from public.staff_working_hours working_hours
    where working_hours.staff_id = p_staff_id
      and working_hours.branch_id = p_branch_id
      and working_hours.weekday = local_weekday
      and working_hours.is_active
      and working_hours.starts_at <= local_start::time
      and working_hours.ends_at >= local_end::time
  ) then
    raise exception using errcode = 'P0001', message = 'outside_working_hours';
  end if;

  if exists (
    select 1
    from public.staff_time_off time_off
    where time_off.staff_id = p_staff_id
      and time_off.branch_id = p_branch_id
      and tstzrange(time_off.starts_at, time_off.ends_at, '[)')
        && tstzrange(p_starts_at, p_ends_at, '[)')
  ) then
    raise exception using errcode = 'P0001', message = 'staff_unavailable';
  end if;

  if exists (
    select 1
    from public.appointments appointment
    where appointment.staff_id = p_staff_id
      and appointment.status in ('pending', 'confirmed', 'in_progress')
      and appointment.booking_range && tstzrange(p_starts_at, p_ends_at, '[)')
      and (p_exclude_appointment_id is null or appointment.id <> p_exclude_appointment_id)
  ) then
    raise exception using errcode = 'P0001', message = 'slot_unavailable';
  end if;
end;
$$;

create or replace function private.create_appointment_internal(
  p_business_id uuid,
  p_branch_id uuid,
  p_staff_id uuid,
  p_service_id uuid,
  p_option_ids uuid[],
  p_starts_at timestamptz,
  p_full_name text,
  p_phone text,
  p_email text,
  p_source public.appointment_source,
  p_actor_user_id uuid,
  p_notes text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  quote record;
  v_normalized_phone text;
  target_customer public.customers%rowtype;
  target_appointment public.appointments%rowtype;
  appointment_end timestamptz;
begin
  if length(trim(coalesce(p_full_name, ''))) < 2 then
    raise exception using errcode = 'P0001', message = 'invalid_full_name';
  end if;

  v_normalized_phone := private.normalize_phone(p_phone);

  select *
  into quote
  from private.calculate_service_quote(p_staff_id, p_service_id, coalesce(p_option_ids, '{}'::uuid[]));

  if quote.business_id <> p_business_id then
    raise exception using errcode = 'P0001', message = 'invalid_business_context';
  end if;

  if not exists (
    select 1
    from public.branches branch
    where branch.id = p_branch_id
      and branch.business_id = p_business_id
      and branch.is_active
  ) then
    raise exception using errcode = 'P0001', message = 'invalid_branch';
  end if;

  if p_source = 'guest' and not exists (
    select 1
    from public.booking_settings settings
    where settings.branch_id = p_branch_id
      and settings.allow_guest_booking
  ) then
    raise exception using errcode = 'P0001', message = 'guest_booking_disabled';
  end if;

  appointment_end := p_starts_at + make_interval(mins => quote.duration_minutes);

  perform private.assert_slot_available(
    p_branch_id,
    p_staff_id,
    p_starts_at,
    appointment_end,
    null,
    p_source <> 'admin'
  );

  if p_actor_user_id is not null and p_source = 'authenticated' then
    select customer.*
    into target_customer
    from public.customers customer
    where customer.business_id = p_business_id
      and customer.user_id = p_actor_user_id
    limit 1;
  end if;

  if p_source = 'authenticated' and target_customer.id is null then
    select customer.*
    into target_customer
    from public.customers customer
    where customer.business_id = p_business_id
      and customer.normalized_phone = v_normalized_phone
    limit 1
    for update;

    if target_customer.id is not null then
      if target_customer.user_id is not null
         or target_customer.email is null
         or lower(target_customer.email) <> lower(coalesce(p_email, '')) then
        raise exception using errcode = 'P0001', message = 'customer_identity_conflict';
      end if;

      update public.customers
      set
        user_id = p_actor_user_id,
        full_name = trim(p_full_name),
        phone = p_phone,
        email = p_email,
        updated_at = now()
      where id = target_customer.id
      returning * into target_customer;
    end if;
  end if;

  if target_customer.id is null then
    insert into public.customers (
      business_id,
      user_id,
      full_name,
      phone,
      normalized_phone,
      email
    )
    values (
      p_business_id,
      case when p_source = 'authenticated' then p_actor_user_id else null end,
      trim(p_full_name),
      p_phone,
      v_normalized_phone,
      nullif(trim(coalesce(p_email, '')), '')
    )
    on conflict (business_id, normalized_phone)
    do update set
      full_name = case
        when public.customers.user_id is null then excluded.full_name
        else public.customers.full_name
      end,
      phone = case
        when public.customers.user_id is null then excluded.phone
        else public.customers.phone
      end,
      email = case
        when public.customers.user_id is null
          then coalesce(excluded.email, public.customers.email)
        else public.customers.email
      end,
      updated_at = now()
    returning * into target_customer;
  else
    begin
      update public.customers
      set
        full_name = trim(p_full_name),
        phone = p_phone,
        normalized_phone = v_normalized_phone,
        email = coalesce(nullif(trim(coalesce(p_email, '')), ''), email),
        updated_at = now()
      where id = target_customer.id
      returning * into target_customer;
    exception
      when unique_violation then
        raise exception using errcode = 'P0001', message = 'customer_identity_conflict';
    end;
  end if;

  begin
    insert into public.appointments (
      business_id,
      branch_id,
      staff_id,
      service_id,
      customer_id,
      created_by,
      source,
      status,
      starts_at,
      ends_at,
      price_agorot,
      duration_minutes,
      option_snapshot,
      customer_name,
      customer_phone,
      customer_email,
      notes
    )
    values (
      p_business_id,
      p_branch_id,
      p_staff_id,
      p_service_id,
      target_customer.id,
      p_actor_user_id,
      p_source,
      'confirmed',
      p_starts_at,
      appointment_end,
      quote.price_agorot,
      quote.duration_minutes,
      quote.option_snapshot,
      target_customer.full_name,
      target_customer.phone,
      target_customer.email,
      nullif(trim(coalesce(p_notes, '')), '')
    )
    returning * into target_appointment;
  exception
    when exclusion_violation then
      raise exception using errcode = 'P0001', message = 'slot_unavailable';
  end;

  return jsonb_build_object(
    'id', target_appointment.id,
    'businessId', target_appointment.business_id,
    'branchId', target_appointment.branch_id,
    'staffId', target_appointment.staff_id,
    'serviceId', target_appointment.service_id,
    'customerId', target_appointment.customer_id,
    'status', target_appointment.status,
    'startsAt', target_appointment.starts_at,
    'endsAt', target_appointment.ends_at,
    'priceAgorot', target_appointment.price_agorot,
    'durationMinutes', target_appointment.duration_minutes,
    'optionSnapshot', target_appointment.option_snapshot,
    'customerName', target_appointment.customer_name,
    'customerPhone', target_appointment.customer_phone
  );
end;
$$;

create or replace function public.get_available_slots(
  p_branch_id uuid,
  p_staff_id uuid,
  p_service_id uuid,
  p_option_ids uuid[],
  p_local_date date
)
returns table (
  slot_time text,
  starts_at timestamptz,
  ends_at timestamptz,
  available boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  quote record;
  settings_row public.booking_settings%rowtype;
begin
  select *
  into quote
  from private.calculate_service_quote(p_staff_id, p_service_id, coalesce(p_option_ids, '{}'::uuid[]));

  select settings.*
  into settings_row
  from public.booking_settings settings
  join public.branches branch on branch.id = settings.branch_id
  where settings.branch_id = p_branch_id
    and branch.business_id = quote.business_id
    and branch.is_active;

  if settings_row.id is null then
    raise exception using errcode = 'P0001', message = 'booking_settings_missing';
  end if;

  if p_local_date < timezone(settings_row.timezone, now())::date
     or p_local_date > timezone(settings_row.timezone, now())::date + settings_row.max_advance_days then
    return;
  end if;

  return query
  with candidate_slots as (
    select
      generate_series(
        ((p_local_date + working_hours.starts_at) at time zone settings_row.timezone),
        ((p_local_date + working_hours.ends_at) at time zone settings_row.timezone)
          - make_interval(mins => quote.duration_minutes),
        make_interval(mins => settings_row.slot_interval_minutes)
      ) as candidate_start
    from public.staff_working_hours working_hours
    where working_hours.staff_id = p_staff_id
      and working_hours.branch_id = p_branch_id
      and working_hours.weekday = extract(dow from p_local_date)::integer
      and working_hours.is_active
  )
  select
    to_char(timezone(settings_row.timezone, candidate.candidate_start), 'HH24:MI'),
    candidate.candidate_start,
    candidate.candidate_start + make_interval(mins => quote.duration_minutes),
    true
  from candidate_slots candidate
  where candidate.candidate_start >= now() + make_interval(mins => settings_row.min_advance_minutes)
    and not exists (
      select 1
      from public.staff_time_off time_off
      where time_off.staff_id = p_staff_id
        and time_off.branch_id = p_branch_id
        and tstzrange(time_off.starts_at, time_off.ends_at, '[)')
          && tstzrange(
            candidate.candidate_start,
            candidate.candidate_start + make_interval(mins => quote.duration_minutes),
            '[)'
          )
    )
    and not exists (
      select 1
      from public.appointments appointment
      where appointment.staff_id = p_staff_id
        and appointment.status in ('pending', 'confirmed', 'in_progress')
        and appointment.booking_range
          && tstzrange(
            candidate.candidate_start,
            candidate.candidate_start + make_interval(mins => quote.duration_minutes),
            '[)'
          )
    )
  order by candidate.candidate_start;
end;
$$;

create or replace function public.create_authenticated_appointment(
  p_business_id uuid,
  p_branch_id uuid,
  p_staff_id uuid,
  p_service_id uuid,
  p_option_ids uuid[],
  p_starts_at timestamptz,
  p_full_name text,
  p_phone text,
  p_notes text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
  current_email text;
begin
  if current_user_id is null then
    raise exception using errcode = 'P0001', message = 'session_expired';
  end if;

  select email into current_email
  from auth.users
  where id = current_user_id;

  return private.create_appointment_internal(
    p_business_id,
    p_branch_id,
    p_staff_id,
    p_service_id,
    coalesce(p_option_ids, '{}'::uuid[]),
    p_starts_at,
    p_full_name,
    p_phone,
    current_email,
    'authenticated',
    current_user_id,
    p_notes
  );
end;
$$;

create or replace function public.create_guest_appointment(
  p_business_id uuid,
  p_branch_id uuid,
  p_staff_id uuid,
  p_service_id uuid,
  p_option_ids uuid[],
  p_starts_at timestamptz,
  p_full_name text,
  p_phone text,
  p_email text default null,
  p_notes text default null
)
returns jsonb
language sql
security definer
set search_path = ''
as $$
  select private.create_appointment_internal(
    p_business_id,
    p_branch_id,
    p_staff_id,
    p_service_id,
    coalesce(p_option_ids, '{}'::uuid[]),
    p_starts_at,
    p_full_name,
    p_phone,
    p_email,
    'guest',
    null,
    p_notes
  );
$$;

create or replace function public.admin_create_appointment(
  p_business_id uuid,
  p_branch_id uuid,
  p_staff_id uuid,
  p_service_id uuid,
  p_option_ids uuid[],
  p_starts_at timestamptz,
  p_full_name text,
  p_phone text,
  p_email text default null,
  p_notes text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
  own_staff_id uuid;
begin
  if current_user_id is null then
    raise exception using errcode = 'P0001', message = 'session_expired';
  end if;

  own_staff_id := private.staff_id_for_user(p_business_id);

  if not private.has_business_role(p_business_id, array['owner', 'manager']::public.business_role[])
     and not (
       private.has_business_role(p_business_id, array['staff']::public.business_role[])
       and own_staff_id = p_staff_id
     ) then
    raise exception using errcode = 'P0001', message = 'permission_denied';
  end if;

  return private.create_appointment_internal(
    p_business_id,
    p_branch_id,
    p_staff_id,
    p_service_id,
    coalesce(p_option_ids, '{}'::uuid[]),
    p_starts_at,
    p_full_name,
    p_phone,
    p_email,
    'admin',
    current_user_id,
    p_notes
  );
end;
$$;

create or replace function private.can_manage_appointment(
  p_appointment_id uuid,
  p_allow_customer boolean
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.appointments appointment
    join public.customers customer on customer.id = appointment.customer_id
    left join public.staff_profiles staff on staff.id = appointment.staff_id
    where appointment.id = p_appointment_id
      and (
        private.has_business_role(
          appointment.business_id,
          array['owner', 'manager']::public.business_role[]
        )
        or (
          private.has_business_role(
            appointment.business_id,
            array['staff']::public.business_role[]
          )
          and staff.user_id = (select auth.uid())
        )
        or (
          p_allow_customer
          and customer.user_id = (select auth.uid())
        )
      )
  );
$$;

create or replace function public.reschedule_appointment(
  p_appointment_id uuid,
  p_starts_at timestamptz,
  p_option_ids uuid[] default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_appointment public.appointments%rowtype;
  quote record;
  target_end timestamptz;
  selected_option_ids uuid[];
  enforce_customer_window boolean;
  cancellation_notice_hours integer;
begin
  if (select auth.uid()) is null then
    raise exception using errcode = 'P0001', message = 'session_expired';
  end if;

  if not private.can_manage_appointment(p_appointment_id, true) then
    raise exception using errcode = 'P0001', message = 'permission_denied';
  end if;

  select * into current_appointment
  from public.appointments
  where id = p_appointment_id
  for update;

  if current_appointment.status not in ('pending', 'confirmed') then
    raise exception using errcode = 'P0001', message = 'appointment_not_editable';
  end if;

  if not private.has_business_role(
    current_appointment.business_id,
    array['owner', 'manager', 'staff']::public.business_role[]
  ) then
    select settings.cancellation_notice_hours
    into cancellation_notice_hours
    from public.booking_settings settings
    where settings.branch_id = current_appointment.branch_id;

    if current_appointment.starts_at
      < now() + make_interval(hours => coalesce(cancellation_notice_hours, 0)) then
      raise exception using errcode = 'P0001', message = 'cancellation_window_closed';
    end if;
  end if;

  selected_option_ids := coalesce(
    p_option_ids,
    array(
      select (option_item ->> 'id')::uuid
      from jsonb_array_elements(current_appointment.option_snapshot) option_item
    )
  );

  select *
  into quote
  from private.calculate_service_quote(
    current_appointment.staff_id,
    current_appointment.service_id,
    selected_option_ids
  );

  target_end := p_starts_at + make_interval(mins => quote.duration_minutes);
  enforce_customer_window := not private.has_business_role(
    current_appointment.business_id,
    array['owner', 'manager', 'staff']::public.business_role[]
  );

  perform private.assert_slot_available(
    current_appointment.branch_id,
    current_appointment.staff_id,
    p_starts_at,
    target_end,
    current_appointment.id,
    enforce_customer_window
  );

  begin
    update public.appointments
    set
      starts_at = p_starts_at,
      ends_at = target_end,
      price_agorot = quote.price_agorot,
      duration_minutes = quote.duration_minutes,
      option_snapshot = quote.option_snapshot,
      updated_at = now()
    where id = current_appointment.id
    returning * into current_appointment;
  exception
    when exclusion_violation then
      raise exception using errcode = 'P0001', message = 'slot_unavailable';
  end;

  return jsonb_build_object(
    'id', current_appointment.id,
    'startsAt', current_appointment.starts_at,
    'endsAt', current_appointment.ends_at,
    'priceAgorot', current_appointment.price_agorot,
    'durationMinutes', current_appointment.duration_minutes,
    'status', current_appointment.status
  );
end;
$$;

create or replace function public.cancel_appointment(
  p_appointment_id uuid,
  p_reason text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  target public.appointments%rowtype;
  cancellation_notice_hours integer;
begin
  if (select auth.uid()) is null then
    raise exception using errcode = 'P0001', message = 'session_expired';
  end if;

  if not private.can_manage_appointment(p_appointment_id, true) then
    raise exception using errcode = 'P0001', message = 'permission_denied';
  end if;

  select *
  into target
  from public.appointments
  where id = p_appointment_id
  for update;

  if target.id is null or target.status in ('completed', 'cancelled', 'no_show') then
    raise exception using errcode = 'P0001', message = 'appointment_not_editable';
  end if;

  if not private.has_business_role(
    target.business_id,
    array['owner', 'manager', 'staff']::public.business_role[]
  ) then
    select settings.cancellation_notice_hours
    into cancellation_notice_hours
    from public.booking_settings settings
    where settings.branch_id = target.branch_id;

    if target.starts_at
      < now() + make_interval(hours => coalesce(cancellation_notice_hours, 0)) then
      raise exception using errcode = 'P0001', message = 'cancellation_window_closed';
    end if;
  end if;

  update public.appointments
  set
    status = 'cancelled',
    cancelled_at = now(),
    cancelled_by = (select auth.uid()),
    cancellation_reason = nullif(trim(coalesce(p_reason, '')), ''),
    updated_at = now()
  where id = p_appointment_id
    and status not in ('completed', 'cancelled', 'no_show')
  returning * into target;

  return jsonb_build_object('id', target.id, 'status', target.status);
end;
$$;

create or replace function public.set_appointment_status(
  p_appointment_id uuid,
  p_status public.appointment_status,
  p_note text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  target public.appointments%rowtype;
begin
  if (select auth.uid()) is null then
    raise exception using errcode = 'P0001', message = 'session_expired';
  end if;

  if not private.can_manage_appointment(p_appointment_id, false) then
    raise exception using errcode = 'P0001', message = 'permission_denied';
  end if;

  select *
  into target
  from public.appointments
  where id = p_appointment_id
  for update;

  if target.id is null then
    raise exception using errcode = 'P0001', message = 'appointment_not_found';
  end if;

  if target.status <> p_status and not (
    (target.status = 'pending' and p_status in ('confirmed', 'cancelled'))
    or
    (
      target.status = 'confirmed'
      and p_status in ('in_progress', 'completed', 'cancelled', 'no_show')
    )
    or
    (
      target.status = 'in_progress'
      and p_status in ('completed', 'cancelled', 'no_show')
    )
  ) then
    raise exception using errcode = 'P0001', message = 'invalid_status_transition';
  end if;

  update public.appointments
  set
    status = p_status,
    cancelled_at = case when p_status = 'cancelled' then now() else cancelled_at end,
    cancelled_by = case when p_status = 'cancelled' then (select auth.uid()) else cancelled_by end,
    cancellation_reason = case
      when p_status = 'cancelled' then nullif(trim(coalesce(p_note, '')), '')
      else cancellation_reason
    end,
    updated_at = now()
  where id = target.id
  returning * into target;

  return jsonb_build_object('id', target.id, 'status', target.status);
end;
$$;

create or replace function public.set_staff_pin(p_pin text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null then
    raise exception using errcode = 'P0001', message = 'session_expired';
  end if;

  if not exists (
    select 1
    from public.business_memberships membership
    where membership.user_id = (select auth.uid())
      and membership.is_active
      and membership.role in ('owner', 'manager', 'staff')
  ) then
    raise exception using errcode = 'P0001', message = 'permission_denied';
  end if;

  if p_pin !~ '^[0-9]{4,6}$' then
    raise exception using errcode = 'P0001', message = 'invalid_pin';
  end if;

  insert into private.staff_pin_credentials (user_id, pin_hash)
  values ((select auth.uid()), crypt(p_pin, gen_salt('bf', 10)))
  on conflict (user_id)
  do update set pin_hash = excluded.pin_hash, updated_at = now();
end;
$$;

create or replace function public.verify_staff_pin(p_pin text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  stored_hash text;
begin
  if (select auth.uid()) is null then
    raise exception using errcode = 'P0001', message = 'session_expired';
  end if;

  select credentials.pin_hash
  into stored_hash
  from private.staff_pin_credentials credentials
  where credentials.user_id = (select auth.uid());

  return stored_hash is not null and crypt(p_pin, stored_hash) = stored_hash;
end;
$$;
