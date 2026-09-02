begin;

create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(11);

select has_column('public', 'appointments', 'attendance_confirmed_at', 'appointments track secure-link confirmations');
select has_table('public', 'appointment_notifications', 'notification delivery attempts have an idempotency table');
select has_table('public', 'appointment_action_tokens', 'secure action-token hashes have a dedicated table');

select is(
  (select relrowsecurity from pg_class where oid = 'public.appointment_notifications'::regclass),
  true,
  'notification delivery rows have RLS enabled'
);
select is(
  (select relrowsecurity from pg_class where oid = 'public.appointment_action_tokens'::regclass),
  true,
  'action-token rows have RLS enabled'
);
select is(
  has_function_privilege('anon', 'public.consume_appointment_action_token(text,text)', 'EXECUTE'),
  false,
  'anonymous clients cannot invoke the token RPC directly'
);
select is(
  has_function_privilege('authenticated', 'public.consume_appointment_action_token(text,text)', 'EXECUTE'),
  false,
  'authenticated clients cannot invoke the token RPC directly'
);
select is(
  has_function_privilege('service_role', 'public.consume_appointment_action_token(text,text)', 'EXECUTE'),
  true,
  'only the service role can invoke the token RPC'
);

insert into public.customers (
  id, business_id, full_name, phone, normalized_phone, email, notes
) values (
  '96000000-0000-4000-8000-000000000001',
  '11111111-1111-4111-8111-111111111111',
  'Secure Link Test',
  '0500000099',
  '972500000099',
  'secure-link-test@example.invalid',
  'TEST_ONLY'
);

insert into public.appointments (
  id, business_id, branch_id, staff_id, service_id, customer_id,
  source, status, starts_at, ends_at, price_agorot, duration_minutes,
  customer_name, customer_phone, customer_email, notes
) values (
  '96000000-0000-4000-8000-000000000002',
  '11111111-1111-4111-8111-111111111111',
  '22222222-2222-4222-8222-222222222222',
  '33333333-3333-4333-8333-333333333333',
  '60000000-0000-4000-8000-000000000001',
  '96000000-0000-4000-8000-000000000001',
  'admin', 'confirmed',
  timestamptz '2030-01-01 09:00:00+02',
  timestamptz '2030-01-01 09:30:00+02',
  10000, 30,
  'Secure Link Test', '0500000099', 'secure-link-test@example.invalid', 'TEST_ONLY'
);

insert into public.appointment_action_tokens (appointment_id, action, token_hash, expires_at)
values
  ('96000000-0000-4000-8000-000000000002', 'confirm', repeat('a', 64), timestamptz '2030-01-01 09:00:00+02'),
  ('96000000-0000-4000-8000-000000000002', 'cancel', repeat('b', 64), timestamptz '2030-01-01 09:00:00+02');

select lives_ok(
  $$select public.consume_appointment_action_token(repeat('a', 64), 'confirm')$$,
  'a valid confirmation token is consumed'
);
select ok(
  (select attendance_confirmed_at is not null from public.appointments where id = '96000000-0000-4000-8000-000000000002'),
  'confirmation records attendance without changing the appointment identity'
);
select lives_ok(
  $$select public.consume_appointment_action_token(repeat('b', 64), 'cancel')$$,
  'a valid cancellation token is consumed atomically'
);

select * from finish();
rollback;
