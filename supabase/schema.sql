create extension if not exists pgcrypto;

create table if not exists public.reports (
  id text primary key,
  workload jsonb not null,
  created_at timestamptz not null default now()
);

create table if not exists public.leads (
  id uuid primary key default gen_random_uuid(),
  report_id text references public.reports(id) on delete set null,
  email text not null,
  company text,
  role text,
  spend_band text,
  kind text not null check (kind in ('report', 'price_alert', 'call')),
  created_at timestamptz not null default now()
);

create table if not exists public.usage_daily (
  day date primary key,
  spend_usd numeric not null default 0,
  reserved_usd numeric not null default 0
);

alter table public.usage_daily add column if not exists reserved_usd numeric not null default 0;

create table if not exists public.usage_reservations (
  id uuid primary key,
  day date not null references public.usage_daily(day),
  estimated_cost_usd numeric not null check (estimated_cost_usd > 0),
  actual_cost_usd numeric,
  state text not null default 'reserved' check (state in ('reserved', 'settled', 'expired')),
  created_at timestamptz not null default now(),
  settled_at timestamptz
);

do $$
declare
  state_constraint text;
begin
  for state_constraint in
    select conname
    from pg_constraint
    where conrelid = 'public.usage_reservations'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) like '%state%'
      and pg_get_constraintdef(oid) not like '%expired%'
  loop
    execute format('alter table public.usage_reservations drop constraint %I', state_constraint);
  end loop;

  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.usage_reservations'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) like '%expired%'
  ) then
    alter table public.usage_reservations
      add constraint usage_reservations_state_check
      check (state in ('reserved', 'settled', 'expired'));
  end if;
end $$;

create index if not exists idx_usage_reservations_day_state_created
  on public.usage_reservations (day, state, created_at);

create table if not exists public.rate_limits (
  key text not null,
  window_start timestamptz not null,
  count integer not null default 0,
  primary key (key, window_start)
);

alter table public.reports enable row level security;
alter table public.leads enable row level security;
alter table public.usage_daily enable row level security;
alter table public.usage_reservations enable row level security;
alter table public.rate_limits enable row level security;

create or replace function public.check_rate_limit(p_key text, p_window_start timestamptz, p_limit integer)
returns table (allowed boolean, request_count integer)
language plpgsql
security definer
set search_path = public
as $fn$
begin
  insert into public.rate_limits as limits (key, window_start, count)
  values (p_key, p_window_start, 1)
  on conflict (key, window_start)
  do update set count = limits.count + 1
  returning count into request_count;

  allowed := request_count <= p_limit;
  return next;
end;
$fn$;

drop function if exists public.reserve_daily_budget(date, uuid, numeric, numeric);

create or replace function public.reserve_daily_budget(
  p_day date,
  p_reservation_id uuid,
  p_estimated_cost_usd numeric,
  p_daily_limit_usd numeric,
  p_stale_after_seconds integer default 300
)
returns boolean
language plpgsql
security definer
set search_path = public
as $fn$
declare
  daily_row public.usage_daily%rowtype;
  released_usd numeric := 0;
begin
  if p_estimated_cost_usd <= 0 or p_daily_limit_usd <= 0 or p_daily_limit_usd > 5 or p_stale_after_seconds < 60 then
    raise exception 'Invalid daily budget reservation';
  end if;

  insert into public.usage_daily (day) values (p_day) on conflict (day) do nothing;

  select * into daily_row
  from public.usage_daily
  where day = p_day
  for update;

  with expired as (
    update public.usage_reservations
    set state = 'expired', settled_at = now()
    where day = p_day
      and state = 'reserved'
      and created_at <= now() - make_interval(secs => p_stale_after_seconds)
    returning estimated_cost_usd
  )
  select coalesce(sum(estimated_cost_usd), 0) into released_usd from expired;

  if released_usd > 0 then
    update public.usage_daily
    set reserved_usd = greatest(0, reserved_usd - released_usd)
    where day = p_day
    returning * into daily_row;
  end if;

  if daily_row.spend_usd + daily_row.reserved_usd + p_estimated_cost_usd > p_daily_limit_usd then
    return false;
  end if;

  update public.usage_daily
  set reserved_usd = reserved_usd + p_estimated_cost_usd
  where day = p_day;

  insert into public.usage_reservations (id, day, estimated_cost_usd)
  values (p_reservation_id, p_day, p_estimated_cost_usd);
  return true;
end;
$fn$;

create or replace function public.settle_daily_budget(p_reservation_id uuid, p_actual_cost_usd numeric)
returns void
language plpgsql
security definer
set search_path = public
as $fn$
declare
  reservation_day date;
  reservation public.usage_reservations%rowtype;
begin
  if p_actual_cost_usd < 0 then
    raise exception 'Invalid actual usage cost';
  end if;

  select day into reservation_day
  from public.usage_reservations
  where id = p_reservation_id;

  if not found then
    raise exception 'Daily budget reservation not found';
  end if;

  -- Lock usage_daily before usage_reservations to match reserve_daily_budget and avoid deadlocks.
  perform 1
  from public.usage_daily
  where day = reservation_day
  for update;

  select * into reservation
  from public.usage_reservations
  where id = p_reservation_id
  for update;

  if not found then
    raise exception 'Daily budget reservation not found';
  end if;
  if reservation.state = 'settled' then
    return;
  end if;

  if reservation.state = 'reserved' then
    update public.usage_daily
    set reserved_usd = greatest(0, reserved_usd - reservation.estimated_cost_usd),
        spend_usd = spend_usd + p_actual_cost_usd
    where day = reservation.day;
  else
    -- Reservation already expired and released reserved_usd; still record late actual spend.
    update public.usage_daily
    set spend_usd = spend_usd + p_actual_cost_usd
    where day = reservation.day;
  end if;

  update public.usage_reservations
  set state = 'settled', actual_cost_usd = p_actual_cost_usd, settled_at = now()
  where id = p_reservation_id;
end;
$fn$;

create or replace function public.save_lead_once(
  p_email text,
  p_company text,
  p_role text,
  p_spend_band text,
  p_kind text,
  p_report_id text
)
returns boolean
language plpgsql
security definer
set search_path = public
as $fn$
declare
  existing_id uuid;
begin
  perform pg_advisory_xact_lock(hashtextextended(
    lower(trim(p_email)) || ':' || p_kind || ':' || coalesce(p_report_id, ''),
    0
  ));

  select id into existing_id
  from public.leads
  where lower(email) = lower(trim(p_email))
    and kind = p_kind
    and report_id is not distinct from p_report_id
  limit 1;

  if existing_id is not null then
    return false;
  end if;

  insert into public.leads (email, company, role, spend_band, kind, report_id)
  values (lower(trim(p_email)), p_company, p_role, p_spend_band, p_kind, p_report_id);
  return true;
end;
$fn$;

revoke all on function public.check_rate_limit(text, timestamptz, integer) from public, anon, authenticated;
revoke all on function public.reserve_daily_budget(date, uuid, numeric, numeric, integer) from public, anon, authenticated;
revoke all on function public.settle_daily_budget(uuid, numeric) from public, anon, authenticated;
revoke all on function public.save_lead_once(text, text, text, text, text, text) from public, anon, authenticated;
grant execute on function public.check_rate_limit(text, timestamptz, integer) to service_role;
grant execute on function public.reserve_daily_budget(date, uuid, numeric, numeric, integer) to service_role;
grant execute on function public.settle_daily_budget(uuid, numeric) to service_role;
grant execute on function public.save_lead_once(text, text, text, text, text, text) to service_role;
grant usage on schema public to service_role;
grant select, insert, update, delete on all tables in schema public to service_role;
grant execute on all functions in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;