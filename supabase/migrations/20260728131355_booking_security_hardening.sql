create table private.guest_booking_rate_limits (
  fingerprint text primary key,
  window_started_at timestamptz not null default now(),
  attempts integer not null default 1,
  updated_at timestamptz not null default now(),
  constraint guest_booking_rate_limits_fingerprint_check
    check (fingerprint ~ '^[0-9a-f]{64}$'),
  constraint guest_booking_rate_limits_attempts_check check (attempts > 0)
);

revoke all on table private.guest_booking_rate_limits
  from public, anon, authenticated;

create or replace function public.consume_guest_booking_rate_limit(
  p_fingerprint text
)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_attempts integer;
begin
  if p_fingerprint !~ '^[0-9a-f]{64}$' then
    raise exception using message = 'invalid_rate_limit_fingerprint', errcode = '22023';
  end if;

  delete from private.guest_booking_rate_limits
  where window_started_at < now() - interval '7 days';

  insert into private.guest_booking_rate_limits (
    fingerprint,
    window_started_at,
    attempts,
    updated_at
  )
  values (p_fingerprint, now(), 1, now())
  on conflict (fingerprint) do update
    set window_started_at = case
          when private.guest_booking_rate_limits.window_started_at
            < now() - interval '15 minutes'
            then now()
          else private.guest_booking_rate_limits.window_started_at
        end,
        attempts = case
          when private.guest_booking_rate_limits.window_started_at
            < now() - interval '15 minutes'
            then 1
          else private.guest_booking_rate_limits.attempts + 1
        end,
        updated_at = now()
  returning attempts into v_attempts;

  return v_attempts <= 5;
end;
$$;

revoke all on function public.consume_guest_booking_rate_limit(text)
  from public, anon, authenticated;
grant execute on function public.consume_guest_booking_rate_limit(text)
  to service_role;
