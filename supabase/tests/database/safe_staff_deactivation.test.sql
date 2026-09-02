begin;

create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(18);

insert into auth.users (
  id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at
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
    ('97000000-0000-4000-8000-000000000001'::uuid, 'deactivation-owner@example.invalid', 'Owner Actor'),
    ('97000000-0000-4000-8000-000000000002'::uuid, 'deactivation-manager@example.invalid', 'Manager Actor'),
    ('97000000-0000-4000-8000-000000000003'::uuid, 'deactivation-staff@example.invalid', 'Staff Actor'),
    ('97000000-0000-4000-8000-000000000011'::uuid, 'deactivation-owner-target@example.invalid', 'Owner Target'),
    ('97000000-0000-4000-8000-000000000012'::uuid, 'deactivation-manager-target@example.invalid', 'Manager Target'),
    ('97000000-0000-4000-8000-000000000013'::uuid, 'deactivation-staff-target@example.invalid', 'Staff Target')
) test_users(user_id, email, display_name);

insert into public.business_memberships (business_id, user_id, role, is_active)
values
  ('11111111-1111-4111-8111-111111111111', '97000000-0000-4000-8000-000000000001', 'owner', true),
  ('11111111-1111-4111-8111-111111111111', '97000000-0000-4000-8000-000000000002', 'manager', true),
  ('11111111-1111-4111-8111-111111111111', '97000000-0000-4000-8000-000000000003', 'staff', true),
  ('11111111-1111-4111-8111-111111111111', '97000000-0000-4000-8000-000000000011', 'owner', true),
  ('11111111-1111-4111-8111-111111111111', '97000000-0000-4000-8000-000000000012', 'manager', true),
  ('11111111-1111-4111-8111-111111111111', '97000000-0000-4000-8000-000000000013', 'staff', true);

insert into public.staff_profiles (
  id, business_id, user_id, display_name, is_active, is_bookable, sort_order
)
values
  ('97100000-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', '97000000-0000-4000-8000-000000000001', 'Owner Actor', true, true, 910),
  ('97100000-0000-4000-8000-000000000002', '11111111-1111-4111-8111-111111111111', '97000000-0000-4000-8000-000000000002', 'Manager Actor', true, true, 920),
  ('97100000-0000-4000-8000-000000000003', '11111111-1111-4111-8111-111111111111', '97000000-0000-4000-8000-000000000003', 'Staff Actor', true, true, 930),
  ('97100000-0000-4000-8000-000000000011', '11111111-1111-4111-8111-111111111111', '97000000-0000-4000-8000-000000000011', 'Owner Target', true, true, 940),
  ('97100000-0000-4000-8000-000000000012', '11111111-1111-4111-8111-111111111111', '97000000-0000-4000-8000-000000000012', 'Manager Target', true, true, 950),
  ('97100000-0000-4000-8000-000000000013', '11111111-1111-4111-8111-111111111111', '97000000-0000-4000-8000-000000000013', 'Staff Target', true, true, 960);

insert into private.staff_pin_credentials (user_id, pin_hash)
values ('97000000-0000-4000-8000-000000000013', crypt('local-test-only', gen_salt('bf')));

insert into public.customers (
  id, business_id, full_name, phone, normalized_phone, email
)
values (
  '97200000-0000-4000-8000-000000000001',
  '11111111-1111-4111-8111-111111111111',
  'History Customer',
  '0500000099',
  '972500000099',
  'history-customer@example.invalid'
);

insert into public.appointments (
  id, business_id, branch_id, staff_id, service_id, customer_id, source, status,
  starts_at, ends_at, price_agorot, duration_minutes, customer_name, customer_phone
)
values (
  '97300000-0000-4000-8000-000000000001',
  '11111111-1111-4111-8111-111111111111',
  '22222222-2222-4222-8222-222222222222',
  '97100000-0000-4000-8000-000000000013',
  '60000000-0000-4000-8000-000000000001',
  '97200000-0000-4000-8000-000000000001',
  'admin',
  'confirmed',
  '2030-01-06 08:00:00+00',
  '2030-01-06 08:30:00+00',
  10000,
  30,
  'History Customer',
  '0500000099'
);

select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claim.sub', '97000000-0000-4000-8000-000000000001', true);

select is(
  (public.get_staff_deactivation_preview('97100000-0000-4000-8000-000000000012')->>'futureAppointments')::integer,
  0,
  'owner can preview manager deactivation'
);

select throws_ok(
  $$select public.get_staff_deactivation_preview('97100000-0000-4000-8000-000000000001')$$,
  'P0001', 'cannot_deactivate_self', 'actor cannot deactivate self'
);

select throws_ok(
  $$select public.get_staff_deactivation_preview('97100000-0000-4000-8000-000000000011')$$,
  'P0001', 'cannot_deactivate_owner', 'owner target is protected'
);

select set_config('request.jwt.claim.sub', '97000000-0000-4000-8000-000000000002', true);
select throws_ok(
  $$select public.get_staff_deactivation_preview('97100000-0000-4000-8000-000000000012')$$,
  'P0001', 'permission_denied', 'manager cannot deactivate manager'
);

select is(
  (public.get_staff_deactivation_preview('97100000-0000-4000-8000-000000000013')->>'futureAppointments')::integer,
  1,
  'manager can preview staff deactivation and sees future appointment count'
);

select set_config('request.jwt.claim.sub', '97000000-0000-4000-8000-000000000003', true);
select throws_ok(
  $$select public.get_staff_deactivation_preview('97100000-0000-4000-8000-000000000013')$$,
  'P0001', 'permission_denied', 'staff cannot deactivate staff'
);

select set_config('request.jwt.claim.sub', '97000000-0000-4000-8000-000000000001', true);
select lives_ok(
  $$select public.deactivate_staff_safely('97100000-0000-4000-8000-000000000013')$$,
  'owner safely deactivates staff'
);

select is((select is_active from public.staff_profiles where id = '97100000-0000-4000-8000-000000000013'), false, 'staff profile is inactive');
select is((select is_bookable from public.staff_profiles where id = '97100000-0000-4000-8000-000000000013'), false, 'staff profile is not bookable');
select is((select is_active from public.business_memberships where user_id = '97000000-0000-4000-8000-000000000013'), false, 'staff membership is inactive');
select is((select count(*)::integer from public.appointments where id = '97300000-0000-4000-8000-000000000001'), 1, 'future appointment is preserved');
select is((select count(*)::integer from public.customers where id = '97200000-0000-4000-8000-000000000001'), 1, 'customer history is preserved');
select is((select count(*)::integer from auth.users where id = '97000000-0000-4000-8000-000000000013'), 1, 'Auth account is preserved');
select is((select count(*)::integer from private.staff_pin_credentials where user_id = '97000000-0000-4000-8000-000000000013'), 1, 'PIN hash row is preserved');
select is((select is_active from public.staff_profiles where id = '97100000-0000-4000-8000-000000000012'), true, 'other staff profiles remain active');
select ok(not has_column_privilege('authenticated', 'public.staff_profiles', 'is_active', 'UPDATE'), 'direct active-state update is revoked');
select ok(not has_table_privilege('authenticated', 'public.staff_profiles', 'DELETE'), 'hard delete privilege is revoked');
select is(
  (select count(*)::integer from public.get_business_staff_management_roster('11111111-1111-4111-8111-111111111111') where id = '97100000-0000-4000-8000-000000000013' and not is_active),
  1,
  'inactive staff remains visible in management roster'
);

select * from finish();
rollback;
