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
  spend_usd numeric not null default 0
);

create table if not exists public.rate_limits (
  key text not null,
  window_start timestamptz not null,
  count integer not null default 0,
  primary key (key, window_start)
);

alter table public.reports enable row level security;
alter table public.leads enable row level security;
alter table public.usage_daily enable row level security;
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

create or replace function public.add_daily_spend(p_day date, p_cost_usd numeric)
returns void
language plpgsql
security definer
set search_path = public
as $fn$
begin
  insert into public.usage_daily as daily (day, spend_usd)
  values (p_day, p_cost_usd)
  on conflict (day)
  do update set spend_usd = daily.spend_usd + excluded.spend_usd;
end;
$fn$;

revoke all on function public.check_rate_limit(text, timestamptz, integer) from public, anon, authenticated;
revoke all on function public.add_daily_spend(date, numeric) from public, anon, authenticated;
grant execute on function public.check_rate_limit(text, timestamptz, integer) to service_role;
grant execute on function public.add_daily_spend(date, numeric) to service_role;
grant usage on schema public to service_role;
grant select, insert, update, delete on all tables in schema public to service_role;
grant execute on all functions in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;