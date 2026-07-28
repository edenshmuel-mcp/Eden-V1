create or replace function public.provision_invited_staff(
  p_business_id uuid,
  p_branch_id uuid,
  p_user_id uuid,
  p_name text,
  p_role public.business_role,
  p_services jsonb
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_staff_id uuid;
  v_service jsonb;
  v_category_id uuid;
  v_service_id uuid;
  v_weekday smallint;
begin
  if p_role not in ('manager'::public.business_role, 'staff'::public.business_role) then
    raise exception using message = 'invalid_staff_role', errcode = '22023';
  end if;

  if length(trim(coalesce(p_name, ''))) < 2 or length(p_name) > 120 then
    raise exception using message = 'invalid_staff_name', errcode = '22023';
  end if;

  if jsonb_typeof(coalesce(p_services, '[]'::jsonb)) <> 'array'
     or jsonb_array_length(coalesce(p_services, '[]'::jsonb)) > 50 then
    raise exception using message = 'invalid_staff_services', errcode = '22023';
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

  insert into public.business_memberships (business_id, user_id, role, is_active)
  values (p_business_id, p_user_id, p_role, true)
  on conflict (business_id, user_id) do update
    set role = case
      when public.business_memberships.role = 'owner'::public.business_role
        then public.business_memberships.role
      else excluded.role
    end,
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

  if not exists (
    select 1
    from public.staff_services assignment
    where assignment.staff_id = v_staff_id
  ) then
    for v_service in
      select value from jsonb_array_elements(coalesce(p_services, '[]'::jsonb))
    loop
      if v_service ->> 'category' not in ('male', 'female')
         or length(trim(coalesce(v_service ->> 'name', ''))) < 2
         or coalesce((v_service ->> 'priceAgorot')::integer, -1) < 0
         or coalesce((v_service ->> 'durationMinutes')::integer, 0) not between 5 and 720 then
        raise exception using message = 'invalid_staff_services', errcode = '22023';
      end if;

      select category.id
      into v_category_id
      from public.service_categories category
      where category.business_id = p_business_id
        and category.audience = v_service ->> 'category'
        and category.is_active
      order by category.sort_order, category.created_at
      limit 1;

      if v_category_id is null then
        raise exception using message = 'service_category_not_found', errcode = 'P0001';
      end if;

      insert into public.services (
        business_id,
        category_id,
        name,
        description,
        price_agorot,
        duration_minutes,
        is_active
      )
      values (
        p_business_id,
        v_category_id,
        trim(v_service ->> 'name'),
        nullif(trim(coalesce(v_service ->> 'description', '')), ''),
        (v_service ->> 'priceAgorot')::integer,
        (v_service ->> 'durationMinutes')::integer,
        true
      )
      returning id into v_service_id;

      insert into public.staff_services (staff_id, service_id, is_active)
      values (v_staff_id, v_service_id, true);
    end loop;
  end if;

  for v_weekday in 0..5 loop
    insert into public.staff_working_hours (
      staff_id,
      branch_id,
      weekday,
      starts_at,
      ends_at,
      is_active
    )
    values (
      v_staff_id,
      p_branch_id,
      v_weekday,
      time '09:00',
      case when v_weekday = 5 then time '14:00' else time '18:00' end,
      true
    )
    on conflict (staff_id, branch_id, weekday) do nothing;
  end loop;

  return v_staff_id;
end;
$$;

revoke all on function public.provision_invited_staff(
  uuid,
  uuid,
  uuid,
  text,
  public.business_role,
  jsonb
) from public, anon, authenticated;

grant execute on function public.provision_invited_staff(
  uuid,
  uuid,
  uuid,
  text,
  public.business_role,
  jsonb
) to service_role;
