alter table public.staff_profiles
  add column gender text,
  add column avatar_source text;

alter table public.staff_profiles
  add constraint staff_profiles_gender_check
    check (gender is null or gender in ('male', 'female')),
  add constraint staff_profiles_avatar_source_check
    check (avatar_source is null or avatar_source in ('automatic', 'manual'));

comment on column public.staff_profiles.gender is
  'Optional staff gender used only for automatic avatar-pool selection.';
comment on column public.staff_profiles.avatar_source is
  'Tracks whether avatar_url was assigned automatically or supplied manually.';

grant select (gender, avatar_source) on public.staff_profiles to authenticated;

-- Profile details are updated through update_staff_profile_details so that managers
-- cannot bypass target-role checks with a direct PostgREST update.
revoke update (display_name, bio, avatar_url) on public.staff_profiles from authenticated;

create or replace function private.next_automatic_staff_avatar(
  p_business_id uuid,
  p_gender text,
  p_exclude_staff_id uuid default null
)
returns table (
  selected_avatar_url text,
  pool_exhausted boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_pool text[];
  v_candidate text;
begin
  if p_gender = 'male' then
    v_pool := array[
      '/staff-avatars/male-01.webp',
      '/staff-avatars/male-02.webp',
      '/staff-avatars/male-03.webp',
      '/staff-avatars/male-default.webp'
    ];
  elsif p_gender = 'female' then
    v_pool := array[
      '/staff-avatars/female-01.webp',
      '/staff-avatars/female-02.webp',
      '/staff-avatars/female-03.webp',
      '/staff-avatars/female-default.webp'
    ];
  else
    raise exception using message = 'invalid_staff_gender', errcode = '22023';
  end if;

  foreach v_candidate in array v_pool
  loop
    if not exists (
      select 1
      from public.staff_profiles staff
      where staff.business_id = p_business_id
        and staff.is_active
        and staff.avatar_url = v_candidate
        and (p_exclude_staff_id is null or staff.id <> p_exclude_staff_id)
    ) then
      return query select v_candidate, false;
      return;
    end if;
  end loop;

  return query select null::text, true;
end;
$$;

revoke all on function private.next_automatic_staff_avatar(uuid, text, uuid)
  from public, anon, authenticated;

create or replace function public.provision_staff_with_profile(
  p_actor_user_id uuid,
  p_business_id uuid,
  p_branch_id uuid,
  p_user_id uuid,
  p_name text,
  p_role public.business_role,
  p_pin text,
  p_gender text,
  p_bio text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor_role public.business_role;
  v_existing_role public.business_role;
  v_staff_id uuid;
  v_bio text;
  v_avatar_url text;
  v_pool_exhausted boolean;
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

  if p_gender is null or p_gender not in ('male', 'female') then
    raise exception using message = 'invalid_staff_gender', errcode = '22023';
  end if;

  v_bio := nullif(trim(coalesce(p_bio, '')), '');
  if length(coalesce(v_bio, '')) > 160
     or coalesce(v_bio, '') ~ '[<>]'
     or coalesce(v_bio, '') ~ E'[\\x01-\\x08\\x0B\\x0C\\x0E-\\x1F\\x7F]' then
    raise exception using message = 'invalid_staff_bio', errcode = '22023';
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

  select avatar.selected_avatar_url, avatar.pool_exhausted
  into v_avatar_url, v_pool_exhausted
  from private.next_automatic_staff_avatar(p_business_id, p_gender, null) avatar;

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
    bio,
    avatar_url,
    gender,
    avatar_source,
    is_active,
    is_bookable
  )
  values (
    p_business_id,
    p_user_id,
    trim(p_name),
    v_bio,
    v_avatar_url,
    p_gender,
    'automatic',
    true,
    true
  )
  on conflict (business_id, user_id) do update
    set display_name = excluded.display_name,
        bio = excluded.bio,
        avatar_url = excluded.avatar_url,
        gender = excluded.gender,
        avatar_source = excluded.avatar_source,
        is_active = true,
        is_bookable = true,
        updated_at = now()
  returning id into v_staff_id;

  insert into private.staff_pin_credentials (user_id, pin_hash)
  values (p_user_id, extensions.crypt(p_pin, extensions.gen_salt('bf', 10)))
  on conflict (user_id) do update
    set pin_hash = excluded.pin_hash,
        updated_at = now();

  return jsonb_build_object(
    'staffId', v_staff_id,
    'avatarPoolExhausted', v_pool_exhausted
  );
end;
$$;

revoke all on function public.provision_staff_with_profile(
  uuid,
  uuid,
  uuid,
  uuid,
  text,
  public.business_role,
  text,
  text,
  text
) from public, anon, authenticated;

grant execute on function public.provision_staff_with_profile(
  uuid,
  uuid,
  uuid,
  uuid,
  text,
  public.business_role,
  text,
  text,
  text
) to service_role;

create or replace function public.update_staff_profile_details(
  p_staff_id uuid,
  p_name text,
  p_gender text,
  p_bio text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_staff public.staff_profiles%rowtype;
  v_actor_role public.business_role;
  v_target_role public.business_role;
  v_bio text;
  v_avatar_url text;
  v_avatar_source text;
  v_pool_exhausted boolean := false;
  v_is_legacy_portrait boolean;
begin
  select staff.*
  into v_staff
  from public.staff_profiles staff
  where staff.id = p_staff_id
  for update;

  if not found then
    raise exception using message = 'invalid_staff_profile', errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(v_staff.business_id::text, 0));

  select membership.role
  into v_actor_role
  from public.business_memberships membership
  where membership.business_id = v_staff.business_id
    and membership.user_id = (select auth.uid())
    and membership.is_active
  limit 1;

  if v_actor_role is null
     or v_actor_role not in ('owner'::public.business_role, 'manager'::public.business_role) then
    raise exception using message = 'permission_denied', errcode = '42501';
  end if;

  select membership.role
  into v_target_role
  from public.business_memberships membership
  where membership.business_id = v_staff.business_id
    and membership.user_id = v_staff.user_id
    and membership.is_active
  limit 1;

  if v_actor_role = 'manager'::public.business_role
     and v_target_role = 'owner'::public.business_role then
    raise exception using message = 'permission_denied', errcode = '42501';
  end if;

  if length(trim(coalesce(p_name, ''))) < 2 or length(p_name) > 120 then
    raise exception using message = 'invalid_staff_name', errcode = '22023';
  end if;

  if p_gender is not null and p_gender not in ('male', 'female') then
    raise exception using message = 'invalid_staff_gender', errcode = '22023';
  end if;

  if v_staff.gender is not null and p_gender is null then
    raise exception using message = 'invalid_staff_gender', errcode = '22023';
  end if;

  v_bio := nullif(trim(coalesce(p_bio, '')), '');
  if length(coalesce(v_bio, '')) > 160
     or coalesce(v_bio, '') ~ '[<>]'
     or coalesce(v_bio, '') ~ E'[\\x01-\\x08\\x0B\\x0C\\x0E-\\x1F\\x7F]' then
    raise exception using message = 'invalid_staff_bio', errcode = '22023';
  end if;

  v_avatar_url := v_staff.avatar_url;
  v_avatar_source := v_staff.avatar_source;
  v_is_legacy_portrait := p_staff_id in (
    '33333333-3333-4333-8333-333333333333'::uuid,
    '44444444-4444-4444-8444-444444444444'::uuid
  );

  if p_gender is not null
     and not v_is_legacy_portrait
     and (v_staff.avatar_url is null or v_staff.avatar_source = 'automatic')
     and (v_staff.avatar_url is null or v_staff.gender is distinct from p_gender) then
    select avatar.selected_avatar_url, avatar.pool_exhausted
    into v_avatar_url, v_pool_exhausted
    from private.next_automatic_staff_avatar(
      v_staff.business_id,
      p_gender,
      p_staff_id
    ) avatar;
    v_avatar_source := 'automatic';
  end if;

  update public.staff_profiles
  set display_name = trim(p_name),
      bio = v_bio,
      gender = p_gender,
      avatar_url = v_avatar_url,
      avatar_source = v_avatar_source,
      updated_at = now()
  where id = p_staff_id;

  if v_staff.user_id is not null then
    update public.profiles
    set full_name = trim(p_name),
        updated_at = now()
    where id = v_staff.user_id;
  end if;

  return jsonb_build_object('avatarPoolExhausted', v_pool_exhausted);
end;
$$;

revoke all on function public.update_staff_profile_details(uuid, text, text, text)
  from public, anon;
grant execute on function public.update_staff_profile_details(uuid, text, text, text)
  to authenticated;
