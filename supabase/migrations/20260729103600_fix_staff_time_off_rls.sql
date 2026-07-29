-- Keep auth user IDs private while allowing staff members to read their own
-- time-off entries through the existing SECURITY DEFINER identity helper.
drop policy if exists staff_time_off_business_read on public.staff_time_off;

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
            private.staff_id_for_user(staff.business_id) = staff.id
            and private.has_business_role(
              staff.business_id,
              array['owner', 'manager', 'staff']::public.business_role[]
            )
          )
        )
    )
  );
