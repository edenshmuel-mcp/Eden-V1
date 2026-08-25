begin;

create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(20);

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
    ('93000000-0000-4000-8000-000000000001'::uuid, 'staff-owner-actor@example.invalid', 'Test Owner'),
    ('93000000-0000-4000-8000-000000000002'::uuid, 'staff-manager-actor@example.invalid', 'Test Manager'),
    ('93000000-0000-4000-8000-000000000003'::uuid, 'staff-actor@example.invalid', 'Test Staff'),
    ('93000000-0000-4000-8000-000000000011'::uuid, 'staff-owner-target@example.invalid', 'Owner Target'),
    ('93000000-0000-4000-8000-000000000012'::uuid, 'staff-manager-target@example.invalid', 'Manager Target'),
    ('93000000-0000-4000-8000-000000000013'::uuid, 'staff-target@example.invalid', 'Staff Target'),
    ('93000000-0000-4000-8000-000000000014'::uuid, 'staff-duplicate-target@example.invalid', 'Duplicate Target'),
    ('93000000-0000-4000-8000-000000000015'::uuid, 'staff-invalid-target@example.invalid', 'Invalid Target'),
    ('93000000-0000-4000-8000-000000000016'::uuid, 'staff-atomic-target@example.invalid', 'Atomic Target'),
    ('93000000-0000-4000-8000-000000000017'::uuid, 'owner-manager-target@example.invalid', 'Owner Manager Target'),
    ('93000000-0000-4000-8000-000000000018'::uuid, 'owner-staff-target@example.invalid', 'Owner Staff Target')
) test_users(user_id, email, display_name);

insert into public.business_memberships (business_id, user_id, role, is_active)
values
  ('11111111-1111-4111-8111-111111111111', '93000000-0000-4000-8000-000000000001', 'owner', true),
  ('11111111-1111-4111-8111-111111111111', '93000000-0000-4000-8000-000000000002', 'manager', true),
  ('11111111-1111-4111-8111-111111111111', '93000000-0000-4000-8000-000000000003', 'staff', true);

select lives_ok(
  format(
    'select public.provision_staff_with_pin(%L, %L, %L, %L, %L, %L, repeat(%L, 6))',
    '93000000-0000-4000-8000-000000000001',
    '11111111-1111-4111-8111-111111111111',
    '22222222-2222-4222-8222-222222222222',
    '93000000-0000-4000-8000-000000000011',
    'Owner Target',
    'owner',
    '1'
  ),
  'owner can create an owner'
);

select is(
  (select role::text from public.business_memberships
   where business_id = '11111111-1111-4111-8111-111111111111'
     and user_id = '93000000-0000-4000-8000-000000000011'),
  'owner',
  'created owner receives the owner role'
);

select lives_ok(
  format(
    'select public.provision_staff_with_pin(%L, %L, %L, %L, %L, %L, repeat(%L, 6))',
    '93000000-0000-4000-8000-000000000001',
    '11111111-1111-4111-8111-111111111111',
    '22222222-2222-4222-8222-222222222222',
    '93000000-0000-4000-8000-000000000017',
    'Owner Manager Target',
    'manager',
    '7'
  ),
  'owner can create a manager'
);

select lives_ok(
  format(
    'select public.provision_staff_with_pin(%L, %L, %L, %L, %L, %L, repeat(%L, 6))',
    '93000000-0000-4000-8000-000000000001',
    '11111111-1111-4111-8111-111111111111',
    '22222222-2222-4222-8222-222222222222',
    '93000000-0000-4000-8000-000000000018',
    'Owner Staff Target',
    'staff',
    '8'
  ),
  'owner can create staff'
);

select lives_ok(
  format(
    'select public.provision_staff_with_pin(%L, %L, %L, %L, %L, %L, repeat(%L, 6))',
    '93000000-0000-4000-8000-000000000002',
    '11111111-1111-4111-8111-111111111111',
    '22222222-2222-4222-8222-222222222222',
    '93000000-0000-4000-8000-000000000012',
    'Manager Target',
    'manager',
    '2'
  ),
  'manager can create a manager'
);

select lives_ok(
  format(
    'select public.provision_staff_with_pin(%L, %L, %L, %L, %L, %L, repeat(%L, 6))',
    '93000000-0000-4000-8000-000000000002',
    '11111111-1111-4111-8111-111111111111',
    '22222222-2222-4222-8222-222222222222',
    '93000000-0000-4000-8000-000000000013',
    'Staff Target',
    'staff',
    '3'
  ),
  'manager can create staff'
);

select ok(
  pg_temp.capture_error(format(
    'select public.provision_staff_with_pin(%L, %L, %L, %L, %L, %L, repeat(%L, 6))',
    '93000000-0000-4000-8000-000000000002',
    '11111111-1111-4111-8111-111111111111',
    '22222222-2222-4222-8222-222222222222',
    '93000000-0000-4000-8000-000000000014',
    'Blocked Owner',
    'owner',
    '4'
  )) like '42501:permission_denied%',
  'manager cannot create an owner'
);

select ok(
  pg_temp.capture_error(format(
    'select public.provision_staff_with_pin(%L, %L, %L, %L, %L, %L, repeat(%L, 6))',
    '93000000-0000-4000-8000-000000000003',
    '11111111-1111-4111-8111-111111111111',
    '22222222-2222-4222-8222-222222222222',
    '93000000-0000-4000-8000-000000000014',
    'Blocked Manager',
    'manager',
    '4'
  )) like '42501:permission_denied%',
  'staff cannot create staff accounts'
);

select ok(
  pg_temp.capture_error(format(
    'select public.provision_staff_with_pin(%L, %L, %L, %L, %L, %L, repeat(%L, 5))',
    '93000000-0000-4000-8000-000000000001',
    '11111111-1111-4111-8111-111111111111',
    '22222222-2222-4222-8222-222222222222',
    '93000000-0000-4000-8000-000000000015',
    'Invalid Pin',
    'staff',
    '5'
  )) like '22023:invalid_pin%',
  'a PIN that is not six digits is rejected'
);

select ok(
  pg_temp.capture_error(format(
    'select public.provision_staff_with_pin(%L, %L, %L, %L, %L, %L, repeat(%L, 6))',
    '93000000-0000-4000-8000-000000000001',
    '11111111-1111-4111-8111-111111111111',
    '22222222-2222-4222-8222-222222222222',
    '93000000-0000-4000-8000-000000000014',
    'Duplicate Pin',
    'staff',
    '3'
  )) like '23505:pin_not_unique%',
  'a duplicate PIN in the same business is rejected'
);

select isnt(
  (select pin_hash from private.staff_pin_credentials
   where user_id = '93000000-0000-4000-8000-000000000013'),
  repeat('3', 6),
  'the PIN is not stored as plaintext'
);

select ok(
  (select extensions.crypt(repeat('3', 6), pin_hash) = pin_hash
   from private.staff_pin_credentials
   where user_id = '93000000-0000-4000-8000-000000000013'),
  'the stored credential is a valid bcrypt hash'
);

select is(
  (select display_name from public.staff_profiles
   where business_id = '11111111-1111-4111-8111-111111111111'
     and user_id = '93000000-0000-4000-8000-000000000013'),
  'Staff Target',
  'the new staff member appears in the existing staff roster'
);

select is(
  (select count(*)::integer
   from public.staff_working_hours working_hours
   join public.staff_profiles staff on staff.id = working_hours.staff_id
   where staff.business_id = '11111111-1111-4111-8111-111111111111'
     and staff.user_id = '93000000-0000-4000-8000-000000000013'),
  0,
  'no working hours are created automatically'
);

select ok(
  pg_temp.capture_error(format(
    'select public.provision_staff_with_pin(%L, %L, %L, %L, %L, %L, repeat(%L, 6))',
    '93000000-0000-4000-8000-000000000001',
    '11111111-1111-4111-8111-111111111111',
    '00000000-0000-4000-8000-000000000000',
    '93000000-0000-4000-8000-000000000016',
    'Atomic Target',
    'staff',
    '6'
  )) like '22023:invalid_branch%',
  'an invalid branch aborts provisioning'
);

select is(
  (select count(*)::integer from public.business_memberships
   where user_id = '93000000-0000-4000-8000-000000000016'),
  0,
  'failed provisioning leaves no membership'
);

select is(
  (select count(*)::integer from private.staff_pin_credentials
   where user_id = '93000000-0000-4000-8000-000000000016'),
  0,
  'failed provisioning leaves no PIN credential'
);

select is(
  (select role::text from public.business_memberships
   where business_id = '11111111-1111-4111-8111-111111111111'
     and user_id = '93000000-0000-4000-8000-000000000002'),
  'manager',
  'the existing manager role remains unchanged'
);

select is(
  has_function_privilege(
    'authenticated',
    'public.provision_staff_with_pin(uuid,uuid,uuid,uuid,text,public.business_role,text)',
    'EXECUTE'
  ),
  false,
  'authenticated clients cannot execute the provisioning RPC directly'
);

select is(
  has_function_privilege(
    'service_role',
    'public.provision_staff_with_pin(uuid,uuid,uuid,uuid,text,public.business_role,text)',
    'EXECUTE'
  ),
  true,
  'only the service role can execute the provisioning RPC'
);

select * from finish();
rollback;
