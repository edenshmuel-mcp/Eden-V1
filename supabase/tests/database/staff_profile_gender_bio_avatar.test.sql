begin;

create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(42);

create or replace function pg_temp.capture_error(p_sql text)
returns text
language plpgsql
as $$
begin
  execute p_sql;
  return null;
exception
  when others then
    return sqlstate || ':' || sqlerrm;
end;
$$;

insert into auth.users (
  id,
  instance_id,
  aud,
  role,
  email,
  encrypted_password,
  email_confirmed_at,
  raw_app_meta_data,
  raw_user_meta_data,
  created_at,
  updated_at
)
select
  user_id,
  '00000000-0000-0000-0000-000000000000',
  'authenticated',
  'authenticated',
  email,
  crypt('LocalTestPassword!', gen_salt('bf')),
  now(),
  '{"provider":"email","providers":["email"]}',
  jsonb_build_object('full_name', display_name),
  now(),
  now()
from (
  values
    ('94000000-0000-4000-8000-000000000001'::uuid, 'profile-owner@example.invalid', 'Profile Owner'),
    ('94000000-0000-4000-8000-000000000002'::uuid, 'profile-manager@example.invalid', 'Profile Manager'),
    ('94000000-0000-4000-8000-000000000003'::uuid, 'profile-staff@example.invalid', 'Profile Staff'),
    ('94000000-0000-4000-8000-000000000011'::uuid, 'profile-male-one@example.invalid', 'Male One'),
    ('94000000-0000-4000-8000-000000000012'::uuid, 'profile-male-two@example.invalid', 'Male Two'),
    ('94000000-0000-4000-8000-000000000013'::uuid, 'profile-male-three@example.invalid', 'Male Three'),
    ('94000000-0000-4000-8000-000000000014'::uuid, 'profile-male-four@example.invalid', 'Male Four'),
    ('94000000-0000-4000-8000-000000000019'::uuid, 'profile-male-five@example.invalid', 'Male Five'),
    ('94000000-0000-4000-8000-000000000015'::uuid, 'profile-female@example.invalid', 'Female One'),
    ('94000000-0000-4000-8000-000000000016'::uuid, 'profile-invalid@example.invalid', 'Invalid Profile'),
    ('94000000-0000-4000-8000-000000000017'::uuid, 'profile-manual@example.invalid', 'Manual Avatar'),
    ('94000000-0000-4000-8000-000000000018'::uuid, 'profile-existing@example.invalid', 'Existing Profile')
) test_users(user_id, email, display_name);

insert into public.business_memberships (business_id, user_id, role, is_active)
values
  ('11111111-1111-4111-8111-111111111111', '94000000-0000-4000-8000-000000000001', 'owner', true),
  ('11111111-1111-4111-8111-111111111111', '94000000-0000-4000-8000-000000000002', 'manager', true),
  ('11111111-1111-4111-8111-111111111111', '94000000-0000-4000-8000-000000000003', 'staff', true);

select has_column('public', 'staff_profiles', 'gender', 'staff_profiles has a gender column');
select has_column('public', 'staff_profiles', 'bio', 'staff_profiles reuses the existing bio column');
select has_column('public', 'staff_profiles', 'avatar_url', 'staff_profiles reuses avatar_url');
select has_column('public', 'staff_profiles', 'avatar_source', 'staff_profiles tracks avatar source');

select lives_ok(
  format(
    'select public.provision_staff_with_profile(%L,%L,%L,%L,%L,%L,repeat(%L,6),%L,%L)',
    '94000000-0000-4000-8000-000000000001',
    '11111111-1111-4111-8111-111111111111',
    '22222222-2222-4222-8222-222222222222',
    '94000000-0000-4000-8000-000000000011',
    'Male One',
    'staff',
    '1',
    'male',
    '  תיאור מקצועי  '
  ),
  'owner can create a male staff profile with a bio'
);

select is(
  (select gender from public.staff_profiles where user_id = '94000000-0000-4000-8000-000000000011'),
  'male',
  'male gender is stored using the technical value'
);
select is(
  (select bio from public.staff_profiles where user_id = '94000000-0000-4000-8000-000000000011'),
  'תיאור מקצועי',
  'professional bio is trimmed before storage'
);
select is(
  (select avatar_source from public.staff_profiles where user_id = '94000000-0000-4000-8000-000000000011'),
  'automatic',
  'new staff receives an automatic avatar source'
);
select matches(
  (select avatar_url from public.staff_profiles where user_id = '94000000-0000-4000-8000-000000000011'),
  '^/staff-avatars/male-[0-9][0-9]\\.webp$',
  'male staff receives an image from the male pool'
);

select lives_ok(
  format(
    'select public.provision_staff_with_profile(%L,%L,%L,%L,%L,%L,repeat(%L,6),%L,%L)',
    '94000000-0000-4000-8000-000000000001',
    '11111111-1111-4111-8111-111111111111',
    '22222222-2222-4222-8222-222222222222',
    '94000000-0000-4000-8000-000000000012',
    'Male Two',
    'staff',
    '2',
    'male',
    ''
  ),
  'a second male staff profile can be created'
);
select isnt(
  (select avatar_url from public.staff_profiles where user_id = '94000000-0000-4000-8000-000000000011'),
  (select avatar_url from public.staff_profiles where user_id = '94000000-0000-4000-8000-000000000012'),
  'two staff members do not share a pool image while one is free'
);

select lives_ok(
  format(
    'select public.provision_staff_with_profile(%L,%L,%L,%L,%L,%L,repeat(%L,6),%L,%L)',
    '94000000-0000-4000-8000-000000000001',
    '11111111-1111-4111-8111-111111111111',
    '22222222-2222-4222-8222-222222222222',
    '94000000-0000-4000-8000-000000000013',
    'Male Three',
    'staff',
    '3',
    'male',
    null
  ),
  'the third male pool image can be assigned'
);
select lives_ok(
  format(
    'select public.provision_staff_with_profile(%L,%L,%L,%L,%L,%L,repeat(%L,6),%L,%L)',
    '94000000-0000-4000-8000-000000000001',
    '11111111-1111-4111-8111-111111111111',
    '22222222-2222-4222-8222-222222222222',
    '94000000-0000-4000-8000-000000000014',
    'Male Four',
    'staff',
    '4',
    'male',
    null
  ),
  'the fourth male pool image can be assigned'
);
select is(
  (select avatar_url from public.staff_profiles where user_id = '94000000-0000-4000-8000-000000000014'),
  '/staff-avatars/male-default.webp',
  'the fourth unique male image uses the matching default asset'
);
select is(
  (
    select count(distinct avatar_url)::integer
    from public.staff_profiles
    where user_id in (
      '94000000-0000-4000-8000-000000000011',
      '94000000-0000-4000-8000-000000000012',
      '94000000-0000-4000-8000-000000000013',
      '94000000-0000-4000-8000-000000000014'
    )
  ),
  4,
  'all four active male staff members receive different pool images'
);
select lives_ok(
  format(
    'select public.provision_staff_with_profile(%L,%L,%L,%L,%L,%L,repeat(%L,6),%L,%L)',
    '94000000-0000-4000-8000-000000000001',
    '11111111-1111-4111-8111-111111111111',
    '22222222-2222-4222-8222-222222222222',
    '94000000-0000-4000-8000-000000000019',
    'Male Five',
    'staff',
    '7',
    'male',
    null
  ),
  'staff creation still succeeds after all unique pool images are used'
);
select is(
  (select avatar_url from public.staff_profiles where user_id = '94000000-0000-4000-8000-000000000019'),
  null,
  'pool exhaustion uses initials instead of duplicating another staff image'
);

select lives_ok(
  format(
    'select public.provision_staff_with_profile(%L,%L,%L,%L,%L,%L,repeat(%L,6),%L,%L)',
    '94000000-0000-4000-8000-000000000002',
    '11111111-1111-4111-8111-111111111111',
    '22222222-2222-4222-8222-222222222222',
    '94000000-0000-4000-8000-000000000015',
    'Female One',
    'staff',
    '5',
    'female',
    'תיאור'
  ),
  'manager can create a female staff profile'
);
select matches(
  (select avatar_url from public.staff_profiles where user_id = '94000000-0000-4000-8000-000000000015'),
  '^/staff-avatars/female-[0-9][0-9]\\.webp$',
  'female staff receives an image from the female pool'
);

select ok(
  pg_temp.capture_error(format(
    'select public.provision_staff_with_profile(%L,%L,%L,%L,%L,%L,repeat(%L,6),%L,%L)',
    '94000000-0000-4000-8000-000000000001',
    '11111111-1111-4111-8111-111111111111',
    '22222222-2222-4222-8222-222222222222',
    '94000000-0000-4000-8000-000000000016',
    'Invalid Gender',
    'staff',
    '6',
    'unknown',
    ''
  )) like '22023:invalid_staff_gender%',
  'unsupported gender is rejected server-side'
);
select ok(
  pg_temp.capture_error(format(
    'select public.provision_staff_with_profile(%L,%L,%L,%L,%L,%L,repeat(%L,6),%L,repeat(%L,161))',
    '94000000-0000-4000-8000-000000000001',
    '11111111-1111-4111-8111-111111111111',
    '22222222-2222-4222-8222-222222222222',
    '94000000-0000-4000-8000-000000000016',
    'Invalid Bio',
    'staff',
    '6',
    'male',
    'א'
  )) like '22023:invalid_staff_bio%',
  'a bio over 160 characters is rejected server-side'
);
select ok(
  pg_temp.capture_error(format(
    'select public.provision_staff_with_profile(%L,%L,%L,%L,%L,%L,repeat(%L,6),%L,%L)',
    '94000000-0000-4000-8000-000000000001',
    '11111111-1111-4111-8111-111111111111',
    '22222222-2222-4222-8222-222222222222',
    '94000000-0000-4000-8000-000000000016',
    'Invalid Markup',
    'staff',
    '6',
    'male',
    '<b>bio</b>'
  )) like '22023:invalid_staff_bio%',
  'markup-like bio content is rejected server-side'
);
select ok(
  pg_temp.capture_error(format(
    'select public.provision_staff_with_profile(%L,%L,%L,%L,%L,%L,repeat(%L,6),%L,%L || chr(1))',
    '94000000-0000-4000-8000-000000000001',
    '11111111-1111-4111-8111-111111111111',
    '22222222-2222-4222-8222-222222222222',
    '94000000-0000-4000-8000-000000000016',
    'Invalid Control Character',
    'staff',
    '6',
    'male',
    'bio'
  )) like '22023:invalid_staff_bio%',
  'control characters in bio content are rejected server-side'
);
select is(
  (select count(*)::integer from public.staff_profiles where user_id = '94000000-0000-4000-8000-000000000016'),
  0,
  'invalid profile data leaves no staff profile'
);

insert into public.profiles (id, full_name)
values
  ('94000000-0000-4000-8000-000000000017', 'Manual Avatar'),
  ('94000000-0000-4000-8000-000000000018', 'Existing Profile');
insert into public.business_memberships (business_id, user_id, role, is_active)
values
  ('11111111-1111-4111-8111-111111111111', '94000000-0000-4000-8000-000000000017', 'staff', true),
  ('11111111-1111-4111-8111-111111111111', '94000000-0000-4000-8000-000000000018', 'staff', true);
insert into public.staff_profiles (
  business_id,
  user_id,
  display_name,
  avatar_url,
  avatar_source,
  is_active,
  is_bookable
)
values
  (
    '11111111-1111-4111-8111-111111111111',
    '94000000-0000-4000-8000-000000000017',
    'Manual Avatar',
    '/personal/manual.webp',
    'manual',
    true,
    true
  ),
  (
    '11111111-1111-4111-8111-111111111111',
    '94000000-0000-4000-8000-000000000018',
    'Existing Profile',
    null,
    null,
    true,
    true
  );

select set_config('request.jwt.claim.sub', '94000000-0000-4000-8000-000000000001', true);
select lives_ok(
  format(
    'select public.update_staff_profile_details(%L,%L,%L,%L)',
    (select id from public.staff_profiles where user_id = '94000000-0000-4000-8000-000000000018'),
    'Existing Profile',
    'female',
    '  תיאור חדש  '
  ),
  'owner can add gender and bio to an existing staff profile'
);
select is(
  (select bio from public.staff_profiles where user_id = '94000000-0000-4000-8000-000000000018'),
  'תיאור חדש',
  'existing staff bio is updated immediately'
);
select matches(
  (select avatar_url from public.staff_profiles where user_id = '94000000-0000-4000-8000-000000000018'),
  '^/staff-avatars/female-[0-9][0-9]\\.webp$',
  'existing staff without an avatar receives a gender-matched automatic image'
);

create temporary table automatic_avatar_before as
select avatar_url
from public.staff_profiles
where user_id = '94000000-0000-4000-8000-000000000011';

select lives_ok(
  format(
    'select public.update_staff_profile_details(%L,%L,%L,%L)',
    (select id from public.staff_profiles where user_id = '94000000-0000-4000-8000-000000000011'),
    'Male One',
    'male',
    'תיאור מעודכן בלבד'
  ),
  'changing only the bio succeeds for an automatic avatar'
);
select is(
  (select avatar_url from public.staff_profiles where user_id = '94000000-0000-4000-8000-000000000011'),
  (select avatar_url from automatic_avatar_before),
  'changing only the bio keeps the automatic avatar stable'
);
select lives_ok(
  format(
    'select public.update_staff_profile_details(%L,%L,%L,%L)',
    (select id from public.staff_profiles where user_id = '94000000-0000-4000-8000-000000000011'),
    'Male One',
    'female',
    'תיאור מעודכן בלבד'
  ),
  'changing gender succeeds for an automatic avatar'
);
select matches(
  (select avatar_url from public.staff_profiles where user_id = '94000000-0000-4000-8000-000000000011'),
  '^/staff-avatars/female-[0-9][0-9]\\.webp$',
  'changing gender moves an automatic avatar to the matching pool'
);
select isnt(
  (select avatar_url from public.staff_profiles where user_id = '94000000-0000-4000-8000-000000000011'),
  (select avatar_url from automatic_avatar_before),
  'changing gender replaces the previous automatic avatar'
);

select lives_ok(
  format(
    'select public.update_staff_profile_details(%L,%L,%L,%L)',
    (select id from public.staff_profiles where user_id = '94000000-0000-4000-8000-000000000017'),
    'Manual Avatar',
    'female',
    'תיאור ידני'
  ),
  'owner can edit a profile that has a manual avatar'
);
select is(
  (select avatar_url from public.staff_profiles where user_id = '94000000-0000-4000-8000-000000000017'),
  '/personal/manual.webp',
  'gender changes never replace a manual avatar'
);

select is(
  (select avatar_url from public.staff_profiles where id = '33333333-3333-4333-8333-333333333333'),
  null,
  'Matan legacy avatar data remains unchanged before explicit editing'
);
select is(
  (select avatar_url from public.staff_profiles where id = '44444444-4444-4444-8444-444444444444'),
  null,
  'Naor legacy avatar data remains unchanged before explicit editing'
);

select set_config('request.jwt.claim.sub', '94000000-0000-4000-8000-000000000003', true);
select ok(
  pg_temp.capture_error(format(
    'select public.update_staff_profile_details(%L,%L,%L,%L)',
    (select id from public.staff_profiles where user_id = '94000000-0000-4000-8000-000000000018'),
    'Blocked Staff Edit',
    'female',
    ''
  )) like '42501:permission_denied%',
  'staff cannot edit staff profiles'
);

select set_config('request.jwt.claim.sub', '94000000-0000-4000-8000-000000000002', true);
select ok(
  pg_temp.capture_error(format(
    'select public.update_staff_profile_details(%L,%L,%L,%L)',
    '33333333-3333-4333-8333-333333333333',
    'Blocked Owner Edit',
    null,
    ''
  )) like '42501:permission_denied%',
  'manager cannot edit an owner profile'
);
select lives_ok(
  format(
    'select public.update_staff_profile_details(%L,%L,%L,%L)',
    (select id from public.staff_profiles where user_id = '94000000-0000-4000-8000-000000000018'),
    'Manager Edited Profile',
    'female',
    'עודכן בידי מנהל'
  ),
  'manager can edit a staff profile'
);

select is(
  has_function_privilege(
    'authenticated',
    'public.provision_staff_with_profile(uuid,uuid,uuid,uuid,text,public.business_role,text,text,text)',
    'EXECUTE'
  ),
  false,
  'authenticated clients cannot call the provisioning RPC directly'
);
select is(
  has_function_privilege(
    'service_role',
    'public.provision_staff_with_profile(uuid,uuid,uuid,uuid,text,public.business_role,text,text,text)',
    'EXECUTE'
  ),
  true,
  'service role can call the provisioning RPC'
);
select is(
  has_function_privilege(
    'authenticated',
    'public.update_staff_profile_details(uuid,text,text,text)',
    'EXECUTE'
  ),
  true,
  'authenticated clients can call the guarded profile-update RPC'
);

select * from finish();
rollback;
