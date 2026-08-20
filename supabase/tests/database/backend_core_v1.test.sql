begin;

create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(23);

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
grant execute on function pg_temp.capture_error(text) to public;

do $$
begin
  if not exists (
    select 1
    from auth.users
    where lower(email) = 'nadavb234@gmail.com'
  ) then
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
    values (
      '90000000-0000-4000-8000-000000000001',
      '00000000-0000-0000-0000-000000000000',
      'authenticated',
      'authenticated',
      'nadavb234@gmail.com',
      crypt('OwnerPass123!', gen_salt('bf')),
      now(),
      '{"provider":"email","providers":["email"]}',
      '{"full_name":"נדב"}',
      now(),
      now()
    );
  end if;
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
values
  (
    '90000000-0000-4000-8000-000000000002',
    '00000000-0000-0000-0000-000000000000',
    'authenticated',
    'authenticated',
    'manager@example.com',
    crypt('ManagerPass123!', gen_salt('bf')),
    now(),
    '{"provider":"email","providers":["email"]}',
    '{"full_name":"מנהלת"}',
    now(),
    now()
  ),
  (
    '90000000-0000-4000-8000-000000000003',
    '00000000-0000-0000-0000-000000000000',
    'authenticated',
    'authenticated',
    'staff@example.com',
    crypt('StaffPass123!', gen_salt('bf')),
    now(),
    '{"provider":"email","providers":["email"]}',
    '{"full_name":"עובד"}',
    now(),
    now()
  ),
  (
    '90000000-0000-4000-8000-000000000004',
    '00000000-0000-0000-0000-000000000000',
    'authenticated',
    'authenticated',
    'customer@example.com',
    crypt('CustomerPass123!', gen_salt('bf')),
    now(),
    '{"provider":"email","providers":["email"]}',
    '{"full_name":"לקוחה"}',
    now(),
    now()
  );

insert into public.business_memberships (business_id, user_id, role)
values
  (
    '11111111-1111-4111-8111-111111111111',
    '90000000-0000-4000-8000-000000000002',
    'manager'
  ),
  (
    '11111111-1111-4111-8111-111111111111',
    '90000000-0000-4000-8000-000000000003',
    'staff'
  );

update public.staff_profiles
set user_id = '90000000-0000-4000-8000-000000000003'
where id = '33333333-3333-4333-8333-333333333333';

insert into public.customers (
  id,
  business_id,
  user_id,
  full_name,
  phone,
  normalized_phone,
  email
)
values
  (
    '91000000-0000-4000-8000-000000000001',
    '11111111-1111-4111-8111-111111111111',
    '90000000-0000-4000-8000-000000000004',
    'לקוחה רשומה',
    '050-111-1111',
    '972501111111',
    'customer@example.com'
  ),
  (
    '91000000-0000-4000-8000-000000000002',
    '11111111-1111-4111-8111-111111111111',
    null,
    'לקוח אחר',
    '050-222-2222',
    '972502222222',
    'other@example.com'
  );

create temporary table test_context (
  slot_start timestamptz not null,
  local_date date not null
);
grant select on test_context to public;

insert into test_context (slot_start, local_date)
select
  (
    (
      timezone('Asia/Jerusalem', now())::date
      + 7
      + ((1 - extract(dow from timezone('Asia/Jerusalem', now()))::integer + 7) % 7)
    ) + time '10:00'
  ) at time zone 'Asia/Jerusalem',
  timezone('Asia/Jerusalem', now())::date
    + 7
    + ((1 - extract(dow from timezone('Asia/Jerusalem', now()))::integer + 7) % 7);

insert into public.appointments (
  id,
  business_id,
  branch_id,
  staff_id,
  service_id,
  customer_id,
  source,
  status,
  starts_at,
  ends_at,
  price_agorot,
  duration_minutes,
  customer_name,
  customer_phone,
  customer_email
)
select
  '92000000-0000-4000-8000-000000000001',
  '11111111-1111-4111-8111-111111111111',
  '22222222-2222-4222-8222-222222222222',
  '33333333-3333-4333-8333-333333333333',
  '60000000-0000-4000-8000-000000000001',
  '91000000-0000-4000-8000-000000000001',
  'admin',
  'confirmed',
  slot_start,
  slot_start + interval '30 minutes',
  10000,
  30,
  'לקוחה רשומה',
  '050-111-1111',
  'customer@example.com'
from test_context;

insert into public.appointments (
  id,
  business_id,
  branch_id,
  staff_id,
  service_id,
  customer_id,
  source,
  status,
  starts_at,
  ends_at,
  price_agorot,
  duration_minutes,
  customer_name,
  customer_phone,
  customer_email
)
select
  '92000000-0000-4000-8000-000000000002',
  '11111111-1111-4111-8111-111111111111',
  '22222222-2222-4222-8222-222222222222',
  '44444444-4444-4444-8444-444444444444',
  '60000000-0000-4000-8000-000000000001',
  '91000000-0000-4000-8000-000000000002',
  'admin',
  'confirmed',
  slot_start,
  slot_start + interval '30 minutes',
  10000,
  30,
  'לקוח אחר',
  '050-222-2222',
  'other@example.com'
from test_context;

select is(
  (
    select role::text
    from public.business_memberships
    where business_id = '11111111-1111-4111-8111-111111111111'
      and user_id = (
        select id
        from auth.users
        where lower(email) = 'nadavb234@gmail.com'
      )
  ),
  'owner',
  'nadavb234@gmail.com receives the owner membership from the auth trigger'
);

select ok(
  not has_table_privilege('anon', 'public.appointments', 'select'),
  'anon has no direct appointments read privilege'
);
select ok(
  not has_table_privilege('anon', 'public.customers', 'select'),
  'anon has no direct customers read privilege'
);
select ok(
  not has_function_privilege(
    'anon',
    'public.create_guest_appointment(uuid,uuid,uuid,uuid,uuid[],timestamp with time zone,text,text,text,text)',
    'execute'
  ),
  'anon cannot execute the server-only guest appointment RPC'
);

select set_config('request.jwt.claim.sub', '90000000-0000-4000-8000-000000000004', true);
select set_config('request.jwt.claim.role', 'authenticated', true);
set local role authenticated;
select is(
  (select count(*) from public.appointments),
  1::bigint,
  'customer sees only their own appointment'
);
select is(
  (select count(*) from public.customers),
  1::bigint,
  'customer sees only their own customer record'
);
reset role;

select set_config('request.jwt.claim.sub', '90000000-0000-4000-8000-000000000003', true);
set local role authenticated;
select is(
  (
    select count(*)
    from public.appointments
    where id in (
      '92000000-0000-4000-8000-000000000001',
      '92000000-0000-4000-8000-000000000002'
    )
  ),
  1::bigint,
  'staff sees only appointments assigned to their staff profile'
);
select is(
  (
    select count(*)
    from public.customers
    where id in (
      '91000000-0000-4000-8000-000000000001',
      '91000000-0000-4000-8000-000000000002'
    )
  ),
  1::bigint,
  'staff sees only customers attached to assigned appointments'
);
reset role;

select set_config('request.jwt.claim.sub', '90000000-0000-4000-8000-000000000002', true);
set local role authenticated;
select is(
  (
    select count(*)
    from public.appointments
    where id in (
      '92000000-0000-4000-8000-000000000001',
      '92000000-0000-4000-8000-000000000002'
    )
  ),
  2::bigint,
  'manager sees all business appointments'
);
reset role;

select set_config(
  'request.jwt.claim.sub',
  (
    select id::text
    from auth.users
    where lower(email) = 'nadavb234@gmail.com'
  ),
  true
);
set local role authenticated;
select is(
  (
    select count(*)
    from public.appointments
    where id in (
      '92000000-0000-4000-8000-000000000001',
      '92000000-0000-4000-8000-000000000002'
    )
  ),
  2::bigint,
  'owner sees all business appointments'
);
reset role;

select ok(
  pg_temp.capture_error($sql$
    insert into public.appointments (
      id, business_id, branch_id, staff_id, service_id, customer_id,
      source, status, starts_at, ends_at, price_agorot, duration_minutes,
      customer_name, customer_phone
    )
    select
      '92000000-0000-4000-8000-000000000003',
      '11111111-1111-4111-8111-111111111111',
      '22222222-2222-4222-8222-222222222222',
      '33333333-3333-4333-8333-333333333333',
      '60000000-0000-4000-8000-000000000001',
      '91000000-0000-4000-8000-000000000001',
      'admin',
      'confirmed',
      slot_start + interval '15 minutes',
      slot_start + interval '45 minutes',
      10000,
      30,
      'לקוחה רשומה',
      '050-111-1111'
    from test_context
  $sql$) like
  '23P01:%',
  'the exclusion constraint rejects a partial overlap'
);

select set_config('request.jwt.claim.sub', '90000000-0000-4000-8000-000000000004', true);
set local role authenticated;
select is(
  (public.cancel_appointment(
    '92000000-0000-4000-8000-000000000001',
    'customer cancellation'
  ) ->> 'status'),
  'cancelled',
  'customer can cancel their own active appointment'
);
reset role;

select lives_ok(
  $sql$
    insert into public.appointments (
      id, business_id, branch_id, staff_id, service_id, customer_id,
      source, status, starts_at, ends_at, price_agorot, duration_minutes,
      customer_name, customer_phone
    )
    select
      '92000000-0000-4000-8000-000000000004',
      '11111111-1111-4111-8111-111111111111',
      '22222222-2222-4222-8222-222222222222',
      '33333333-3333-4333-8333-333333333333',
      '60000000-0000-4000-8000-000000000001',
      '91000000-0000-4000-8000-000000000001',
      'admin',
      'confirmed',
      slot_start,
      slot_start + interval '30 minutes',
      10000,
      30,
      'לקוחה רשומה',
      '050-111-1111'
    from test_context
  $sql$,
  'cancelling an appointment releases the slot'
);

select set_config('request.jwt.claim.sub', '90000000-0000-4000-8000-000000000004', true);
set local role authenticated;
select is(
  (
    public.create_authenticated_appointment(
      '11111111-1111-4111-8111-111111111111',
      '22222222-2222-4222-8222-222222222222',
      '33333333-3333-4333-8333-333333333333',
      '60000000-0000-4000-8000-000000000001',
      '{}'::uuid[],
      (select slot_start + interval '2 hours' from test_context),
      'לקוחה רשומה',
      '050-111-1111',
      null
    ) ->> 'priceAgorot'
  )::integer,
  10000,
  'server calculates and snapshots the catalog price'
);

select ok(
  pg_temp.capture_error($sql$
    select public.create_authenticated_appointment(
      '11111111-1111-4111-8111-111111111111',
      '22222222-2222-4222-8222-222222222222',
      '33333333-3333-4333-8333-333333333333',
      '60000000-0000-4000-8000-000000000001',
      '{}'::uuid[],
      ((select local_date from test_context) + time '03:00') at time zone 'Asia/Jerusalem',
      'לקוחה רשומה',
      '050-111-1111',
      null
    )
  $sql$) like
  'P0001:outside_working_hours%',
  'booking outside working hours returns a stable error'
);
reset role;

select ok(
  pg_temp.capture_error($sql$
    insert into public.staff_time_off (
      staff_id, branch_id, kind, starts_at, ends_at, note
    )
    select
      '33333333-3333-4333-8333-333333333333',
      '22222222-2222-4222-8222-222222222222',
      'manual_block',
      slot_start + interval '2 hours',
      slot_start + interval '2 hours 30 minutes',
      'overlapping block'
    from test_context
  $sql$) like
  'P0001:block_overlaps_appointment%',
  'a manual block cannot overlap an active appointment'
);

insert into public.staff_time_off (
  staff_id,
  branch_id,
  kind,
  starts_at,
  ends_at,
  note
)
select
  '33333333-3333-4333-8333-333333333333',
  '22222222-2222-4222-8222-222222222222',
  'break',
  (local_date + time '14:00') at time zone 'Asia/Jerusalem',
  (local_date + time '15:00') at time zone 'Asia/Jerusalem',
  'test break'
from test_context;

select set_config('request.jwt.claim.sub', '90000000-0000-4000-8000-000000000004', true);
set local role authenticated;
select ok(
  pg_temp.capture_error($sql$
    select public.create_authenticated_appointment(
      '11111111-1111-4111-8111-111111111111',
      '22222222-2222-4222-8222-222222222222',
      '33333333-3333-4333-8333-333333333333',
      '60000000-0000-4000-8000-000000000001',
      '{}'::uuid[],
      ((select local_date from test_context) + time '14:00') at time zone 'Asia/Jerusalem',
      'לקוחה רשומה',
      '050-111-1111',
      null
    )
  $sql$) like
  'P0001:staff_unavailable%',
  'a staff break blocks appointment creation'
);

select ok(
  pg_temp.capture_error($sql$
    select public.set_appointment_status(
      '92000000-0000-4000-8000-000000000002',
      'completed',
      null
    )
  $sql$) like
  'P0001:permission_denied%',
  'customer cannot change another appointment status'
);
reset role;

select is(
  timezone('Asia/Jerusalem', timestamptz '2026-07-28 06:00:00+00')::time,
  time '09:00',
  'summer timestamps use the Jerusalem daylight-saving offset'
);
select is(
  timezone('Asia/Jerusalem', timestamptz '2026-12-28 07:00:00+00')::time,
  time '09:00',
  'winter timestamps use the Jerusalem standard-time offset'
);

select is(
  (
    select bool_and(public.consume_guest_booking_rate_limit(
      repeat('a', 63) || series::text
    ))
    from generate_series(1, 5) series
  ),
  true,
  'the first five distinct guest booking fingerprints are accepted'
);
select is(
  (
    select bool_and(result)
    from (
      select public.consume_guest_booking_rate_limit(repeat('b', 64)) as result
      from generate_series(1, 5)
    ) attempts
  ),
  true,
  'five attempts for one guest fingerprint are accepted'
);
select is(
  public.consume_guest_booking_rate_limit(repeat('b', 64)),
  false,
  'the sixth guest booking attempt in the window is rejected'
);

select * from finish();
rollback;
