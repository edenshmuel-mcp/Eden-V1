begin;

drop policy if exists staff_working_hours_management
  on public.staff_working_hours;

create policy staff_working_hours_management
  on public.staff_working_hours for all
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
              array['staff']::public.business_role[]
            )
          )
        )
    )
  )
  with check (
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
              array['staff']::public.business_role[]
            )
          )
        )
    )
  );

commit;
