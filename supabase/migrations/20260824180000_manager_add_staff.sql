create or replace function public.provision_staff_with_pin(
  p_actor_user_id uuid,
  p_business_id uuid,
  p_branch_id uuid,
  p_user_id uuid,
  p_name text,
  p_role public.business_role,
  p_pin text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor_role public.business_role;
  v_existing_role public.business_role;
  v_staff_id uuid;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_business_id::text, 0));

  select membership.role
  into v_actor_role
  from public.business_memberships membership
  where membership.business_id = p_business_id
    and membership.user_id = p_actor_user_id
    and membership.is_active
  limit 1;

  if v_actor_role is null
     or v_actor_role not in ('owner'::public.business_role, 'manager'::public.business_role) then
    raise exception using message = 'permission_denied', errcode = '42501';
  end if;

  if p_role is null or p_role not in (
    'owner'::public.business_role,
    'manager'::public.business_role,
    'staff'::public.business_role
  ) then
    raise exception using message = 'invalid_staff_role', errcode = '22023';
  end if;

  if v_actor_role = 'manager'::public.business_role
     and p_role = 'owner'::public.business_role then
    raise exception using message = 'permission_denied', errcode = '42501';
  end if;

  if length(trim(coalesce(p_name, ''))) < 2 or length(p_name) > 120 then
    raise exception using message = 'invalid_staff_name', errcode = '22023';
  end if;

  if p_pin is null or p_pin !~ '^[0-9]{6}$' then
    raise exception using message = 'invalid_pin', errcode = '22023';
  end if;

  if not exists (
    select 1
    from public.branches branch
    where branch.id = p_branch_id
      and branch.business_id = p_business_id
      and branch.is_active
  ) then
    raise exception using message = 'invalid_branch', errcode = '22023';
  end if;

  if not exists (select 1 from auth.users app_user where app_user.id = p_user_id) then
    raise exception using message = 'invalid_auth_user', errcode = '22023';
  end if;

  select membership.role
  into v_existing_role
  from public.business_memberships membership
  where membership.business_id = p_business_id
    and membership.user_id = p_user_id
  limit 1;

  if v_existing_role = 'owner'::public.business_role then
    raise exception using message = 'cannot_change_owner', errcode = '42501';
  end if;

  if exists (
    select 1
    from private.staff_pin_credentials credentials
    join public.business_memberships membership
      on membership.user_id = credentials.user_id
     and membership.business_id = p_business_id
     and membership.is_active
    where credentials.user_id <> p_user_id
      and extensions.crypt(p_pin, credentials.pin_hash) = credentials.pin_hash
  ) then
    raise exception using message = 'pin_not_unique', errcode = '23505';
  end if;

  insert into public.profiles (id, full_name)
  values (p_user_id, trim(p_name))
  on conflict (id) do update
    set full_name = excluded.full_name,
        updated_at = now();

  insert into public.business_memberships (business_id, user_id, role, is_active)
  values (p_business_id, p_user_id, p_role, true)
  on conflict (business_id, user_id) do update
    set role = excluded.role,
        is_active = true,
        updated_at = now();

  insert into public.staff_profiles (
    business_id,
    user_id,
    display_name,
    is_active,
    is_bookable
  )
  values (p_business_id, p_user_id, trim(p_name), true, true)
  on conflict (business_id, user_id) do update
    set display_name = excluded.display_name,
        is_active = true,
        is_bookable = true,
        updated_at = now()
  returning id into v_staff_id;

  insert into private.staff_pin_credentials (user_id, pin_hash)
  values (p_user_id, extensions.crypt(p_pin, extensions.gen_salt('bf', 10)))
  on conflict (user_id) do update
    set pin_hash = excluded.pin_hash,
        updated_at = now();

  return v_staff_id;
end;
$$;

revoke all on function public.provision_staff_with_pin(
  uuid,
  uuid,
  uuid,
  uuid,
  text,
  public.business_role,
  text
) from public, anon, authenticated;

grant execute on function public.provision_staff_with_pin(
  uuid,
  uuid,
  uuid,
  uuid,
  text,
  public.business_role,
  text
) to service_role;
