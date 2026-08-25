-- Deploy the previous invite-staff version before executing this rollback.
begin;

revoke execute on function public.update_staff_profile_details(uuid, text, text, text)
  from authenticated;
revoke execute on function public.provision_staff_with_profile(
  uuid,
  uuid,
  uuid,
  uuid,
  text,
  public.business_role,
  text,
  text,
  text
) from service_role;

drop function if exists public.update_staff_profile_details(uuid, text, text, text);
drop function if exists public.provision_staff_with_profile(
  uuid,
  uuid,
  uuid,
  uuid,
  text,
  public.business_role,
  text,
  text,
  text
);
drop function if exists private.next_automatic_staff_avatar(uuid, text, uuid);

grant update (display_name, bio, avatar_url)
  on public.staff_profiles to authenticated;

alter table public.staff_profiles
  drop constraint if exists staff_profiles_avatar_source_check,
  drop constraint if exists staff_profiles_gender_check,
  drop column if exists avatar_source,
  drop column if exists gender;

commit;
