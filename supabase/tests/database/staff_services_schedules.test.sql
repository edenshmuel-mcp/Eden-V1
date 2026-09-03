begin;

create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(3);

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
values
  (
    '95000000-0000-4000-8000-000000000001',
    '00000000-0000-0000-0000-000000000000',
    'authenticated',
    'authenticated',
    'schedule-staff@example.invalid',
    crypt('LocalScheduleTest!', gen_salt('bf')),
    now(),
    '{"provider":"email","providers":["email"]}',
    '{"full_name":"Schedule Staff"}',
    now(),
    now()
  ),
  (
    '95000000-0000-4000-8000-000000000002',
    '00000000-0000-0000-0000-000000000000',
    'authenticated',
    'authenticated',
    'schedule-manager@example.invalid',
    crypt('LocalScheduleTest!', gen_salt('bf')),
    now(),
    '{"provider":"email","providers":["email"]}',
    '{"full_name":"Schedule Manager"}',
    now(),
    now()
  );

insert into public.business_memberships (business_id, user_id, role, is_active)
values
  (
    '11111111-1111-4111-8111-111111111111',
    '95000000-0000-4000-8000-000000000001',
    'staff',
    true
  ),
  (
    '11111111-1111-4111-8111-111111111111',
    '95000000-0000-4000-8000-000000000002',
    'manager',
    true
  );

update public.staff_profiles
set user_id = '95000000-0000-4000-8000-000000000001'
where id = '33333333-3333-4333-8333-333333333333';

insert into public.staff_working_hours (
  staff_id,
  branch_id,
  weekday,
  starts_at,
  ends_at,
  is_active
)
values
  (
    '33333333-3333-4333-8333-333333333333',
    '22222222-2222-4222-8222-222222222222',
    0,
    '09:00',
    '18:00',
    true
  ),
  (
    '44444444-4444-4444-8444-444444444444',
    '22222222-2222-4222-8222-222222222222',
    0,
    '09:00',
    '18:00',
    true
  )
on conflict (staff_id, branch_id, weekday)
do update set starts_at = excluded.starts_at, ends_at = excluded.ends_at, is_active = true;

select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claim.sub', '95000000-0000-4000-8000-000000000001', true);
set local role authenticated;

select results_eq(
  $sql$
    with changed as (
      update public.staff_working_hours
      set ends_at = '17:30'
      where staff_id = '33333333-3333-4333-8333-333333333333'
        and weekday = 0
      returning 1
    )
    select count(*)::bigint from changed
  $sql$,
  'values (1::bigint)',
  'staff can update only their own working-hours row'
);

select results_eq(
  $sql$
    with changed as (
      update public.staff_working_hours
      set ends_at = '17:30'
      where staff_id = '44444444-4444-4444-8444-444444444444'
        and weekday = 0
      returning 1
    )
    select count(*)::bigint from changed
  $sql$,
  'values (0::bigint)',
  'staff cannot update another staff member working-hours row'
);

reset role;
select set_config('request.jwt.claim.sub', '95000000-0000-4000-8000-000000000002', true);
set local role authenticated;

select results_eq(
  $sql$
    with changed as (
      update public.staff_working_hours
      set ends_at = '17:00'
      where staff_id = '44444444-4444-4444-8444-444444444444'
        and weekday = 0
      returning 1
    )
    select count(*)::bigint from changed
  $sql$,
  'values (1::bigint)',
  'manager can update another staff member working-hours row'
);

reset role;
select * from finish();
rollback;
