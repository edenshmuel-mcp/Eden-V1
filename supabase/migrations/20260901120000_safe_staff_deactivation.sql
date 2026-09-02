-- Safe staff deactivation keeps all historical records while preventing new bookings.
-- It is intentionally exposed only through guarded RPCs.

create or replace function public.get_business_staff_management_roster(p_business_id uuid)
returns table (
  id uuid,
  display_name text,
  role public.business_role,
  account_linked boolean,
  sort_order integer,
  is_active boolean,
  is_bookable boolean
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
    staff.sort_order,
    staff.is_active,
    staff.is_bookable
  from public.staff_profiles staff
  left join public.business_memberships membership
    on membership.business_id = staff.business_id
   and membership.user_id = staff.user_id
  where staff.business_id = p_business_id
    and (
      v_is_management
      or (staff.user_id = (select auth.uid()) and staff.is_active)
    )
  order by staff.is_active desc, staff.sort_order, staff.created_at;
end;
$$;

create or replace function public.get_staff_deactivation_preview(p_staff_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_actor_id uuid := (select auth.uid());
  v_actor_role public.business_role;
  v_target public.staff_profiles%rowtype;
  v_target_role public.business_role;
  v_future_appointments integer;
begin
  if v_actor_id is null then
    raise exception using errcode = 'P0001', message = 'session_expired';
  end if;

  select staff.* into v_target
  from public.staff_profiles staff
  where staff.id = p_staff_id;

  if v_target.id is null then
    raise exception using errcode = 'P0001', message = 'invalid_staff_profile';
  end if;
  if not v_target.is_active then
    raise exception using errcode = 'P0001', message = 'staff_already_inactive';
  end if;
  if v_target.user_id = v_actor_id then
    raise exception using errcode = 'P0001', message = 'cannot_deactivate_self';
  end if;

  select membership.role into v_actor_role
  from public.business_memberships membership
  where membership.business_id = v_target.business_id
    and membership.user_id = v_actor_id
    and membership.is_active;

  select membership.role into v_target_role
  from public.business_memberships membership
  where membership.business_id = v_target.business_id
    and membership.user_id = v_target.user_id;
  v_target_role := coalesce(v_target_role, 'staff'::public.business_role);

  if v_target_role = 'owner' then
    raise exception using errcode = 'P0001', message = 'cannot_deactivate_owner';
  end if;
  if not (
    (v_actor_role = 'owner' and v_target_role in ('manager', 'staff'))
    or (v_actor_role = 'manager' and v_target_role = 'staff')
  ) then
    raise exception using errcode = 'P0001', message = 'permission_denied';
  end if;

  select count(*)::integer into v_future_appointments
  from public.appointments appointment
  where appointment.staff_id = p_staff_id
    and appointment.status in ('pending', 'confirmed', 'in_progress')
    and appointment.starts_at >= now();

  return jsonb_build_object('futureAppointments', v_future_appointments);
end;
$$;

create or replace function public.deactivate_staff_safely(p_staff_id uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_actor_id uuid := (select auth.uid());
  v_actor_role public.business_role;
  v_target public.staff_profiles%rowtype;
  v_target_role public.business_role;
  v_future_appointments integer;
begin
  if v_actor_id is null then
    raise exception using errcode = 'P0001', message = 'session_expired';
  end if;

  select staff.* into v_target
  from public.staff_profiles staff
  where staff.id = p_staff_id
  for update;

  if v_target.id is null then
    raise exception using errcode = 'P0001', message = 'invalid_staff_profile';
  end if;
  if not v_target.is_active then
    raise exception using errcode = 'P0001', message = 'staff_already_inactive';
  end if;
  if v_target.user_id = v_actor_id then
    raise exception using errcode = 'P0001', message = 'cannot_deactivate_self';
  end if;

  select membership.role into v_actor_role
  from public.business_memberships membership
  where membership.business_id = v_target.business_id
    and membership.user_id = v_actor_id
    and membership.is_active
  for update;

  select membership.role into v_target_role
  from public.business_memberships membership
  where membership.business_id = v_target.business_id
    and membership.user_id = v_target.user_id
  for update;
  v_target_role := coalesce(v_target_role, 'staff'::public.business_role);

  if v_target_role = 'owner' then
    raise exception using errcode = 'P0001', message = 'cannot_deactivate_owner';
  end if;
  if not (
    (v_actor_role = 'owner' and v_target_role in ('manager', 'staff'))
    or (v_actor_role = 'manager' and v_target_role = 'staff')
  ) then
    raise exception using errcode = 'P0001', message = 'permission_denied';
  end if;

  select count(*)::integer into v_future_appointments
  from public.appointments appointment
  where appointment.staff_id = p_staff_id
    and appointment.status in ('pending', 'confirmed', 'in_progress')
    and appointment.starts_at >= now();

  update public.staff_profiles
  set is_active = false,
      is_bookable = false,
      updated_at = now()
  where id = p_staff_id;

  if v_target.user_id is not null then
    update public.business_memberships
    set is_active = false,
        updated_at = now()
    where business_id = v_target.business_id
      and user_id = v_target.user_id;
  end if;

  return jsonb_build_object('futureAppointments', v_future_appointments);
end;
$$;

-- Prevent owners or managers from bypassing the guarded RPC through PostgREST.
revoke update (is_active, is_bookable) on public.staff_profiles from authenticated;
revoke delete on public.staff_profiles from authenticated;

revoke execute on function public.get_business_staff_management_roster(uuid)
  from public, anon;
revoke execute on function public.get_staff_deactivation_preview(uuid)
  from public, anon;
revoke execute on function public.deactivate_staff_safely(uuid)
  from public, anon;
grant execute on function public.get_business_staff_management_roster(uuid)
  to authenticated;
grant execute on function public.get_staff_deactivation_preview(uuid)
  to authenticated;
grant execute on function public.deactivate_staff_safely(uuid)
  to authenticated;
