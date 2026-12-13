-- Run in Supabase SQL editor (or with Supabase CLI).
create extension if not exists pgcrypto;
create table public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
create table public.qr_batches (
  id uuid primary key default gen_random_uuid(),
  created_by uuid references auth.users(id),
  quantity_requested integer not null check (quantity_requested between 1 and 5000),
  quantity_generated integer not null default 0 check (quantity_generated >= 0),
  status text not null default 'processing' check (status in ('processing','completed','failed')),
  error_message text,
  created_at timestamptz not null default now(),
  finished_at timestamptz
);
create table public.qr_codes (
  id uuid primary key default gen_random_uuid(),
  qr_identifier text not null unique,
  activation_code_hash text not null unique,
  activation_code_encrypted text not null,
  destination_url text,
  destination_category text not null default 'Website',
  status text not null default 'generated' check (status in ('generated','inactive','active','disabled')),
  previous_status text check (previous_status in ('generated','inactive','active')),
  batch_id uuid references public.qr_batches(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  activated_at timestamptz,
  activation_code_consumed_at timestamptz,
  disabled_at timestamptz,
  constraint active_qr_is_activated check (
    status <> 'active' or (destination_url is not null and activated_at is not null and activation_code_consumed_at is not null)
  ),
  constraint disabled_has_prior_state check (status <> 'disabled' or previous_status is not null),
  constraint unactivated_has_no_destination check (status not in ('generated','inactive') or (destination_url is null and activation_code_consumed_at is null))
);
create index qr_codes_created_idx on public.qr_codes(created_at desc);
create index qr_codes_status_created_idx on public.qr_codes(status, created_at desc);
create index qr_codes_batch_idx on public.qr_codes(batch_id);
create extension if not exists pg_trgm;
create index qr_codes_destination_trgm_idx on public.qr_codes using gin(destination_url gin_trgm_ops);
create table public.app_settings (
  id integer primary key default 1 check (id=1),
  brand_name text not null default 'ONETAPGEN',
  brand_logo_path text,
  updated_at timestamptz not null default now()
);
insert into public.app_settings(id) values(1);
create table public.public_rate_limits (
  key text primary key,
  window_start timestamptz not null,
  request_count integer not null default 1
);
-- No public table policies: REST users cannot read or mutate private records.
alter table public.admin_users enable row level security;
alter table public.qr_batches enable row level security;
alter table public.qr_codes enable row level security;
alter table public.app_settings enable row level security;
alter table public.public_rate_limits enable row level security;
revoke all on all tables in schema public from anon, authenticated;
-- All security-definer RPCs below are explicitly service_role only.
create or replace function public.activate_qr_once(p_qr_id uuid, p_activation_hash text, p_destination text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare v_count integer;
begin
  update public.qr_codes set
    destination_url=p_destination, status='active',
    activated_at=now(), activation_code_consumed_at=now(), updated_at=now()
  where id=p_qr_id and activation_code_hash=p_activation_hash
    and activation_code_consumed_at is null and destination_url is null
    and status in ('generated','inactive');
  get diagnostics v_count = row_count;
  return v_count=1;
end; $$;
create or replace function public.update_qr_destination(p_qr_id uuid, p_activation_hash text, p_destination text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare v_count integer;
begin
  update public.qr_codes set destination_url=p_destination, updated_at=now()
  where id=p_qr_id and activation_code_hash=p_activation_hash
    and status='active' and activation_code_consumed_at is not null;
  get diagnostics v_count = row_count;
  return v_count=1;
end; $$;
create or replace function public.admin_change_status(p_ids uuid[], p_action text)
returns integer language plpgsql security definer set search_path = '' as $$
declare v_count integer;
begin
  if p_action='disable' then
    update public.qr_codes set previous_status=status, status='disabled', disabled_at=now(), updated_at=now()
    where id=any(p_ids) and status<>'disabled';
  elsif p_action='enable' then
    update public.qr_codes set status=previous_status, previous_status=null, disabled_at=null, updated_at=now()
    where id=any(p_ids) and status='disabled' and previous_status is not null;
  elsif p_action='issue' then
    update public.qr_codes set status='inactive', updated_at=now()
    where id=any(p_ids) and status='generated';
  else
    raise exception 'Invalid action';
  end if;
  get diagnostics v_count = row_count;
  return v_count;
end; $$;
create or replace function public.admin_activate_qrs(p_ids uuid[], p_destination text)
returns integer language plpgsql security definer set search_path = '' as $$
declare v_count integer;
begin
  update public.qr_codes set destination_url=p_destination, status='active', activated_at=now(),
    activation_code_consumed_at=now(), updated_at=now()
  where id=any(p_ids) and status in ('generated','inactive') and destination_url is null
    and activation_code_consumed_at is null;
  get diagnostics v_count=row_count;
  return v_count;
end; $$;
create or replace function public.check_public_rate_limit(p_key text, p_limit integer, p_window_seconds integer)
returns boolean language plpgsql security definer set search_path = '' as $$
declare v_count integer;
begin
  if p_limit<1 or p_window_seconds<1 then return false; end if;
  insert into public.public_rate_limits as rl(key,window_start,request_count)
    values(p_key,now(),1)
  on conflict (key) do update set
    request_count=case when now()-rl.window_start > make_interval(secs=>p_window_seconds)
      then 1 else rl.request_count+1 end,
    window_start=case when now()-rl.window_start > make_interval(secs=>p_window_seconds)
      then now() else rl.window_start end
  returning request_count into v_count;
  return v_count<=p_limit;
end; $$;
create or replace function public.search_qr_codes(
  p_search text default '', p_activation_hash text default '', p_status text default '',
  p_date_from date default null, p_date_to date default null,
  p_limit integer default 25, p_offset integer default 0, p_batch uuid default null
) returns table (
  id uuid, qr_identifier text, destination_url text, destination_category text,
  status text, batch_id uuid, created_at timestamptz, activated_at timestamptz, total bigint
) language sql stable security definer set search_path = '' as $$
  select q.id, q.qr_identifier, q.destination_url, q.destination_category,
         q.status, q.batch_id, q.created_at, q.activated_at, count(*) over() as total
  from public.qr_codes q
  where (p_batch is null or q.batch_id=p_batch)
    and (coalesce(p_search,'')='' or q.qr_identifier ilike '%'||p_search||'%'
         or q.destination_url ilike '%'||p_search||'%'
         or (p_activation_hash<>'' and q.activation_code_hash=p_activation_hash))
    and (coalesce(p_status,'')='' or q.status=p_status)
    and (p_date_from is null or q.created_at >= p_date_from::timestamptz)
    and (p_date_to is null or q.created_at < (p_date_to + 1)::timestamptz)
  order by q.created_at desc, q.id desc
  limit least(greatest(p_limit,1),100) offset greatest(p_offset,0);
$$;
-- Defensive: RPC default privilege is PUBLIC in PostgreSQL unless explicitly revoked.
revoke all on function public.activate_qr_once(uuid,text,text) from public,anon,authenticated;
revoke all on function public.update_qr_destination(uuid,text,text) from public,anon,authenticated;
revoke all on function public.admin_change_status(uuid[],text) from public,anon,authenticated;
revoke all on function public.admin_activate_qrs(uuid[],text) from public,anon,authenticated;
revoke all on function public.check_public_rate_limit(text,integer,integer) from public,anon,authenticated;
revoke all on function public.search_qr_codes(text,text,text,date,date,integer,integer,uuid) from public,anon,authenticated;
grant execute on function public.activate_qr_once(uuid,text,text) to service_role;
grant execute on function public.update_qr_destination(uuid,text,text) to service_role;
grant execute on function public.admin_change_status(uuid[],text) to service_role;
grant execute on function public.admin_activate_qrs(uuid[],text) to service_role;
grant execute on function public.check_public_rate_limit(text,integer,integer) to service_role;
grant execute on function public.search_qr_codes(text,text,text,date,date,integer,integer,uuid) to service_role;
-- QR center logos reside in private storage and are retrieved by authenticated server API only.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
  values('onetapgen-brand','onetapgen-brand',false,1048576,array['image/png'])
on conflict (id) do nothing;
