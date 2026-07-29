alter default privileges for role postgres in schema public
  revoke select, insert, update, delete on tables from anon, authenticated;
alter default privileges for role postgres in schema public
  revoke usage, select on sequences from anon, authenticated;
alter default privileges for role postgres in schema public
  revoke execute on functions from public, anon, authenticated;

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
    'appointments',
    'appointment_status_history'
  ]
  loop
    execute format('alter table public.%I enable row level security', table_name);
    execute format('revoke all on table public.%I from anon, authenticated', table_name);
  end loop;
end;
$$;

grant usage on schema public to anon, authenticated;
grant usage on schema private to anon, authenticated;
revoke all on all functions in schema private from public, anon, authenticated;
grant execute on function private.has_business_role(uuid, public.business_role[])
  to anon, authenticated;
grant execute on function private.staff_id_for_user(uuid)
  to authenticated;
grant execute on function private.can_view_customer(uuid)
  to authenticated;
grant execute on function private.can_view_appointment(uuid)
  to authenticated;

create policy profiles_select_own
  on public.profiles for select
  to authenticated
  using ((select auth.uid()) = id);

create policy profiles_update_own
  on public.profiles for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

create policy businesses_public_read
  on public.businesses for select
  to anon, authenticated
  using (is_active);

create policy businesses_owner_update
  on public.businesses for update
  to authenticated
  using (private.has_business_role(id, array['owner']::public.business_role[]))
  with check (private.has_business_role(id, array['owner']::public.business_role[]));

create policy branches_public_read
  on public.branches for select
  to anon, authenticated
  using (is_active);

create policy branches_management
  on public.branches for all
  to authenticated
  using (
    private.has_business_role(
      business_id,
      array['owner', 'manager']::public.business_role[]
    )
  )
  with check (
    private.has_business_role(
      business_id,
      array['owner', 'manager']::public.business_role[]
    )
  );

create policy memberships_select_allowed
  on public.business_memberships for select
  to authenticated
  using (
    user_id = (select auth.uid())
    or private.has_business_role(
      business_id,
      array['owner', 'manager']::public.business_role[]
    )
  );

create policy memberships_owner_manage
  on public.business_memberships for all
  to authenticated
  using (private.has_business_role(business_id, array['owner']::public.business_role[]))
  with check (private.has_business_role(business_id, array['owner']::public.business_role[]));

create policy staff_profiles_public_read
  on public.staff_profiles for select
  to anon
  using (is_active and is_bookable);

create policy staff_profiles_authenticated_read
  on public.staff_profiles for select
  to authenticated
  using (
    (is_active and is_bookable)
    or private.has_business_role(
      business_id,
      array['owner', 'manager', 'staff']::public.business_role[]
    )
  );

create policy staff_profiles_management
  on public.staff_profiles for all
  to authenticated
  using (
    private.has_business_role(
      business_id,
      array['owner', 'manager']::public.business_role[]
    )
  )
  with check (
    private.has_business_role(
      business_id,
      array['owner', 'manager']::public.business_role[]
    )
  );

create policy service_categories_public_read
  on public.service_categories for select
  to anon, authenticated
  using (is_active);

create policy service_categories_management
  on public.service_categories for all
  to authenticated
  using (
    private.has_business_role(
      business_id,
      array['owner', 'manager']::public.business_role[]
    )
  )
  with check (
    private.has_business_role(
      business_id,
      array['owner', 'manager']::public.business_role[]
    )
  );

create policy services_public_read
  on public.services for select
  to anon, authenticated
  using (is_active);

create policy services_management
  on public.services for all
  to authenticated
  using (
    private.has_business_role(
      business_id,
      array['owner', 'manager']::public.business_role[]
    )
  )
  with check (
    private.has_business_role(
      business_id,
      array['owner', 'manager']::public.business_role[]
    )
  );

create policy service_option_groups_public_read
  on public.service_option_groups for select
  to anon, authenticated
  using (
    exists (
      select 1
      from public.services service
      where service.id = service_id
        and service.is_active
    )
  );

create policy service_option_groups_management
  on public.service_option_groups for all
  to authenticated
  using (
    exists (
      select 1
      from public.services service
      where service.id = service_id
        and private.has_business_role(
          service.business_id,
          array['owner', 'manager']::public.business_role[]
        )
    )
  )
  with check (
    exists (
      select 1
      from public.services service
      where service.id = service_id
        and private.has_business_role(
          service.business_id,
          array['owner', 'manager']::public.business_role[]
        )
    )
  );

create policy service_options_public_read
  on public.service_options for select
  to anon, authenticated
  using (
    is_active
    and exists (
      select 1
      from public.service_option_groups option_group
      join public.services service on service.id = option_group.service_id
      where option_group.id = group_id
        and service.is_active
    )
  );

create policy service_options_management
  on public.service_options for all
  to authenticated
  using (
    exists (
      select 1
      from public.service_option_groups option_group
      join public.services service on service.id = option_group.service_id
      where option_group.id = group_id
        and private.has_business_role(
          service.business_id,
          array['owner', 'manager']::public.business_role[]
        )
    )
  )
  with check (
    exists (
      select 1
      from public.service_option_groups option_group
      join public.services service on service.id = option_group.service_id
      where option_group.id = group_id
        and private.has_business_role(
          service.business_id,
          array['owner', 'manager']::public.business_role[]
        )
    )
  );

create policy staff_services_public_read
  on public.staff_services for select
  to anon, authenticated
  using (
    is_active
    and exists (
      select 1
      from public.staff_profiles staff
      join public.services service on service.id = service_id
      where staff.id = staff_id
        and staff.is_active
        and staff.is_bookable
        and service.is_active
        and staff.business_id = service.business_id
    )
  );

create policy staff_services_management
  on public.staff_services for all
  to authenticated
  using (
    exists (
      select 1
      from public.staff_profiles staff
      where staff.id = staff_id
        and private.has_business_role(
          staff.business_id,
          array['owner', 'manager']::public.business_role[]
        )
    )
  )
  with check (
    exists (
      select 1
      from public.staff_profiles staff
      where staff.id = staff_id
        and private.has_business_role(
          staff.business_id,
          array['owner', 'manager']::public.business_role[]
        )
    )
  );

create policy booking_settings_public_read
  on public.booking_settings for select
  to anon, authenticated
  using (
    exists (
      select 1
      from public.branches branch
      where branch.id = branch_id
        and branch.is_active
    )
  );

create policy booking_settings_management
  on public.booking_settings for all
  to authenticated
  using (
    exists (
      select 1
      from public.branches branch
      where branch.id = branch_id
        and private.has_business_role(
          branch.business_id,
          array['owner', 'manager']::public.business_role[]
        )
    )
  )
  with check (
    exists (
      select 1
      from public.branches branch
      where branch.id = branch_id
        and private.has_business_role(
          branch.business_id,
          array['owner', 'manager']::public.business_role[]
        )
    )
  );

create policy staff_working_hours_public_read
  on public.staff_working_hours for select
  to anon, authenticated
  using (is_active);

create policy staff_working_hours_management
  on public.staff_working_hours for all
  to authenticated
  using (
    exists (
      select 1
      from public.staff_profiles staff
      where staff.id = staff_id
        and private.has_business_role(
          staff.business_id,
          array['owner', 'manager']::public.business_role[]
        )
    )
  )
  with check (
    exists (
      select 1
      from public.staff_profiles staff
      where staff.id = staff_id
        and private.has_business_role(
          staff.business_id,
          array['owner', 'manager']::public.business_role[]
        )
    )
  );

create policy staff_time_off_business_read
  on public.staff_time_off for select
  to authenticated
  using (
    exists (
      select 1
      from public.staff_profiles staff
      where staff.id = staff_id
        and (
          private.has_business_role(
            staff.business_id,
            array['owner', 'manager']::public.business_role[]
          )
          or (
            staff.user_id = (select auth.uid())
            and private.has_business_role(
              staff.business_id,
              array['owner', 'manager', 'staff']::public.business_role[]
            )
          )
        )
    )
  );

create policy staff_time_off_management
  on public.staff_time_off for all
  to authenticated
  using (
    exists (
      select 1
      from public.staff_profiles staff
      where staff.id = staff_id
        and private.has_business_role(
          staff.business_id,
          array['owner', 'manager']::public.business_role[]
        )
    )
  )
  with check (
    exists (
      select 1
      from public.staff_profiles staff
      where staff.id = staff_id
        and private.has_business_role(
          staff.business_id,
          array['owner', 'manager']::public.business_role[]
        )
    )
  );

create policy customers_select_allowed
  on public.customers for select
  to authenticated
  using (private.can_view_customer(id));

create policy customers_management_update
  on public.customers for update
  to authenticated
  using (
    private.has_business_role(
      business_id,
      array['owner', 'manager']::public.business_role[]
    )
  )
  with check (
    private.has_business_role(
      business_id,
      array['owner', 'manager']::public.business_role[]
    )
  );

create policy appointments_select_allowed
  on public.appointments for select
  to authenticated
  using (private.can_view_appointment(id));

create policy appointment_status_history_select_allowed
  on public.appointment_status_history for select
  to authenticated
  using (private.can_view_appointment(appointment_id));

grant select, update on public.profiles to authenticated;
grant select, update on public.businesses to authenticated;
grant select on public.businesses to anon;
grant select, insert, update, delete on public.branches to authenticated;
grant select on public.branches to anon;
grant select, insert, update, delete on public.business_memberships to authenticated;
grant select (
  id,
  business_id,
  display_name,
  bio,
  avatar_url,
  is_active,
  is_bookable,
  sort_order,
  created_at,
  updated_at
) on public.staff_profiles to anon, authenticated;
grant insert (
  business_id,
  display_name,
  bio,
  avatar_url,
  is_active,
  is_bookable,
  sort_order
) on public.staff_profiles to authenticated;
grant update (
  display_name,
  bio,
  avatar_url,
  is_active,
  is_bookable,
  sort_order
) on public.staff_profiles to authenticated;
grant delete on public.staff_profiles to authenticated;
grant select, insert, update, delete on public.service_categories to authenticated;
grant select on public.service_categories to anon;
grant select, insert, update, delete on public.services to authenticated;
grant select on public.services to anon;
grant select, insert, update, delete on public.service_option_groups to authenticated;
grant select on public.service_option_groups to anon;
grant select, insert, update, delete on public.service_options to authenticated;
grant select on public.service_options to anon;
grant select, insert, update, delete on public.staff_services to authenticated;
grant select on public.staff_services to anon;
grant select, insert, update, delete on public.booking_settings to authenticated;
grant select on public.booking_settings to anon;
grant select, insert, update, delete on public.staff_working_hours to authenticated;
grant select on public.staff_working_hours to anon;
grant select, insert, update, delete on public.staff_time_off to authenticated;
grant select, update on public.customers to authenticated;
grant select on public.appointments to authenticated;
grant select on public.appointment_status_history to authenticated;

revoke execute on all functions in schema public from public, anon, authenticated;

grant execute on function public.get_available_slots(uuid, uuid, uuid, uuid[], date)
  to anon, authenticated;
grant execute on function public.get_my_staff_id(uuid)
  to authenticated;
grant execute on function public.get_business_staff_roster(uuid)
  to authenticated;
grant execute on function public.create_authenticated_appointment(
  uuid, uuid, uuid, uuid, uuid[], timestamptz, text, text, text
) to authenticated;
grant execute on function public.admin_create_appointment(
  uuid, uuid, uuid, uuid, uuid[], timestamptz, text, text, text, text
) to authenticated;
grant execute on function public.reschedule_appointment(uuid, timestamptz, uuid[])
  to authenticated;
grant execute on function public.cancel_appointment(uuid, text)
  to authenticated;
grant execute on function public.set_appointment_status(
  uuid, public.appointment_status, text
) to authenticated;
grant execute on function public.set_staff_pin(text)
  to authenticated;
grant execute on function public.verify_staff_pin(text)
  to authenticated;

revoke execute on function public.create_guest_appointment(
  uuid, uuid, uuid, uuid, uuid[], timestamptz, text, text, text, text
) from public, anon, authenticated;
grant execute on function public.create_guest_appointment(
  uuid, uuid, uuid, uuid, uuid[], timestamptz, text, text, text, text
) to service_role;
