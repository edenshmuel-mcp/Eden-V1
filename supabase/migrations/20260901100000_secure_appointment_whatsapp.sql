begin;

alter table public.appointments
  add column if not exists attendance_confirmed_at timestamptz;

create table if not exists public.appointment_notifications (
  id uuid primary key default gen_random_uuid(),
  appointment_id uuid not null references public.appointments(id) on delete cascade,
  channel text not null,
  kind text not null,
  status text not null default 'pending',
  provider_message_id text,
  error_code text,
  sent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint appointment_notifications_channel_check check (channel = 'whatsapp'),
  constraint appointment_notifications_kind_check check (kind = 'booking_confirmation'),
  constraint appointment_notifications_status_check check (status in ('pending', 'sent', 'failed')),
  unique (appointment_id, channel, kind)
);

create table if not exists public.appointment_action_tokens (
  id uuid primary key default gen_random_uuid(),
  appointment_id uuid not null references public.appointments(id) on delete cascade,
  action text not null,
  token_hash text not null unique,
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now(),
  constraint appointment_action_tokens_action_check check (action in ('confirm', 'cancel')),
  constraint appointment_action_tokens_hash_check check (token_hash ~ '^[0-9a-f]{64}$'),
  unique (appointment_id, action)
);

create index if not exists appointment_action_tokens_lookup_idx
  on public.appointment_action_tokens (token_hash, action)
  where used_at is null;

alter table public.appointment_notifications enable row level security;
alter table public.appointment_action_tokens enable row level security;

revoke all on public.appointment_notifications from anon, authenticated;
revoke all on public.appointment_action_tokens from anon, authenticated;
grant all on public.appointment_notifications to service_role;
grant all on public.appointment_action_tokens to service_role;

create or replace function public.consume_appointment_action_token(
  p_token_hash text,
  p_action text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_token public.appointment_action_tokens%rowtype;
  target_appointment public.appointments%rowtype;
  cancellation_notice_hours integer;
begin
  if p_action not in ('confirm', 'cancel')
     or p_token_hash !~ '^[0-9a-f]{64}$' then
    raise exception using errcode = 'P0001', message = 'invalid_action_token';
  end if;

  select token.*
  into target_token
  from public.appointment_action_tokens token
  where token.token_hash = p_token_hash
    and token.action = p_action
  for update;

  if target_token.id is null
     or target_token.used_at is not null
     or target_token.expires_at <= now() then
    raise exception using errcode = 'P0001', message = 'invalid_action_token';
  end if;

  select appointment.*
  into target_appointment
  from public.appointments appointment
  where appointment.id = target_token.appointment_id
  for update;

  if target_appointment.id is null
     or target_appointment.status in ('completed', 'cancelled', 'no_show') then
    raise exception using errcode = 'P0001', message = 'appointment_not_editable';
  end if;

  if p_action = 'confirm' then
    update public.appointments
    set attendance_confirmed_at = coalesce(attendance_confirmed_at, now()),
        updated_at = now()
    where id = target_appointment.id;
  else
    select settings.cancellation_notice_hours
    into cancellation_notice_hours
    from public.booking_settings settings
    where settings.branch_id = target_appointment.branch_id;

    if target_appointment.starts_at
       < now() + make_interval(hours => coalesce(cancellation_notice_hours, 0)) then
      raise exception using errcode = 'P0001', message = 'cancellation_window_closed';
    end if;

    update public.appointments
    set status = 'cancelled',
        cancelled_at = now(),
        cancelled_by = null,
        cancellation_reason = 'customer_secure_link',
        updated_at = now()
    where id = target_appointment.id
      and status in ('pending', 'confirmed', 'in_progress');
  end if;

  update public.appointment_action_tokens
  set used_at = now()
  where id = target_token.id;

  return jsonb_build_object('ok', true, 'action', p_action);
end;
$$;

revoke all on function public.consume_appointment_action_token(text, text) from public, anon, authenticated;
grant execute on function public.consume_appointment_action_token(text, text) to service_role;

commit;
