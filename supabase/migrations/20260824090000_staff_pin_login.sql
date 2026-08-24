create or replace function public.set_staff_pin_for_user(
  p_business_id uuid,
  p_user_id uuid,
  p_pin text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role public.business_role;
begin
  if p_pin !~ '^[0-9]{6}$' then
    raise exception using errcode = '22023', message = 'invalid_pin';
  end if;

  select membership.role
  into v_role
  from public.business_memberships membership
  where membership.business_id = p_business_id
    and membership.user_id = p_user_id
    and membership.is_active
    and membership.role in ('owner', 'manager', 'staff')
  limit 1;

  if v_role is null then
    raise exception using errcode = 'P0001', message = 'permission_denied';
  end if;

  if v_role <> 'owner' and not exists (
    select 1
    from public.staff_profiles staff
    where staff.business_id = p_business_id
      and staff.user_id = p_user_id
      and staff.is_active
  ) then
    raise exception using errcode = 'P0001', message = 'staff_profile_not_linked';
  end if;

  if exists (
    select 1
    from private.staff_pin_credentials credentials
    where credentials.user_id <> p_user_id
      and extensions.crypt(p_pin, credentials.pin_hash) = credentials.pin_hash
  ) then
    raise exception using errcode = '23505', message = 'pin_not_unique';
  end if;

  insert into private.staff_pin_credentials (user_id, pin_hash)
  values (p_user_id, extensions.crypt(p_pin, extensions.gen_salt('bf', 10)))
  on conflict (user_id)
  do update set pin_hash = excluded.pin_hash, updated_at = now();
end;
$$;

create or replace function public.resolve_staff_pin_login(
  p_business_id uuid,
  p_pin text
)
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_matches uuid[];
begin
  if p_pin !~ '^[0-9]{6}$' then
    return null;
  end if;

  select array_agg(candidate.user_id order by candidate.user_id)
  into v_matches
  from (
    select distinct credentials.user_id
    from private.staff_pin_credentials credentials
    join public.business_memberships membership
      on membership.user_id = credentials.user_id
     and membership.business_id = p_business_id
     and membership.is_active
     and membership.role in ('owner', 'manager', 'staff')
    where extensions.crypt(p_pin, credentials.pin_hash) = credentials.pin_hash
      and (
        membership.role = 'owner'
        or exists (
          select 1
          from public.staff_profiles staff
          where staff.business_id = p_business_id
            and staff.user_id = credentials.user_id
            and staff.is_active
        )
      )
  ) candidate;

  if coalesce(cardinality(v_matches), 0) <> 1 then
    return null;
  end if;

  return v_matches[1];
end;
$$;

revoke all on function public.set_staff_pin_for_user(uuid, uuid, text)
  from public, anon, authenticated;
grant execute on function public.set_staff_pin_for_user(uuid, uuid, text)
  to service_role;

revoke all on function public.resolve_staff_pin_login(uuid, text)
  from public, anon, authenticated;
grant execute on function public.resolve_staff_pin_login(uuid, text)
  to service_role;
