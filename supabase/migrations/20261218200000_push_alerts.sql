-- Spec 102 (#187): opt-in unread newsletter alerts and the icon badge.
-- reader_alerts holds each reader's choices; alert_devices the devices that receive alerts.
-- The app writes both only through the checked functions below; the alerts worker (service role)
-- asks alerts_due() who is due, sends, then records the alert or marks a dead device.

-- 1. Choices --------------------------------------------------------------------------------

create table public.reader_alerts (
  owner_id uuid primary key references auth.users (id) on delete cascade,
  alerts_on boolean not null default false,
  frequency text not null default 'arrival' check (frequency in ('arrival', 'few', 'daily')),
  daily_time time not null default '08:00',
  badge_on boolean not null default false,
  time_zone text not null default 'UTC' check (char_length(time_zone) between 1 and 64),
  answered_at timestamptz,
  last_alert_at timestamptz,
  last_alert_count integer check (last_alert_count >= 1),
  updated_at timestamptz not null default now()
);
create trigger reader_alerts_touch before update on public.reader_alerts
  for each row execute function public.touch_updated_at();

-- 2. Devices --------------------------------------------------------------------------------

create table public.alert_devices (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  device_key text not null check (device_key ~ '^[A-Za-z0-9_-]{16,64}$'),
  platform text not null check (platform in ('web', 'android', 'desktop')),
  endpoint text check (char_length(endpoint) between 1 and 4096),
  p256dh text check (char_length(p256dh) between 1 and 200),
  auth text check (char_length(auth) between 1 and 100),
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  failed_at timestamptz,
  unique (owner_id, device_key),
  unique (endpoint),
  constraint alert_devices_address check (
    case platform
      when 'web' then endpoint is not null and p256dh is not null and auth is not null
      when 'android' then endpoint is not null and p256dh is null and auth is null
      else endpoint is null and p256dh is null and auth is null
    end
  )
);
create index alert_devices_owner_idx on public.alert_devices (owner_id) where failed_at is null;

alter table public.reader_alerts enable row level security;
alter table public.alert_devices enable row level security;
revoke all on table public.reader_alerts, public.alert_devices from anon, authenticated;
grant select on public.reader_alerts, public.alert_devices to authenticated;
create policy reader_alerts_select on public.reader_alerts for select to authenticated
  using (owner_id = (select auth.uid()));
create policy alert_devices_select on public.alert_devices for select to authenticated
  using (owner_id = (select auth.uid()));

-- 3. Functions for the app ------------------------------------------------------------------

create function public.alerts_check(p_frequency text, p_daily_time time, p_time_zone text)
returns void
language plpgsql
stable
set search_path = ''
as $$
begin
  if p_frequency is null or p_frequency not in ('arrival', 'few', 'daily') then
    raise exception 'unknown alert frequency' using errcode = '22023';
  end if;
  if p_daily_time is null then
    raise exception 'a daily time is needed' using errcode = '22023';
  end if;
  if p_time_zone is null or not exists (select 1 from pg_catalog.pg_timezone_names where name = p_time_zone) then
    raise exception 'unknown time zone' using errcode = '22023';
  end if;
end;
$$;
revoke execute on function public.alerts_check(text, time, text) from public, anon;
grant execute on function public.alerts_check(text, time, text) to authenticated;

-- Saves the caller's choices; never touches the answer or the last alert.
create function public.set_alerts(
  p_alerts_on boolean, p_frequency text, p_daily_time time, p_badge_on boolean, p_time_zone text
)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
begin
  if uid is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  perform public.alerts_check(p_frequency, p_daily_time, p_time_zone);
  insert into public.reader_alerts (owner_id, alerts_on, frequency, daily_time, badge_on, time_zone)
  values (uid, coalesce(p_alerts_on, false), p_frequency, p_daily_time, coalesce(p_badge_on, false), p_time_zone)
  on conflict (owner_id) do update
    set alerts_on = excluded.alerts_on,
        frequency = excluded.frequency,
        daily_time = excluded.daily_time,
        badge_on = excluded.badge_on,
        time_zone = excluded.time_zone;
end;
$$;
revoke execute on function public.set_alerts(boolean, text, time, boolean, text) from public, anon;
grant execute on function public.set_alerts(boolean, text, time, boolean, text) to authenticated;

-- The first-time ask: the same as set_alerts, and the answer is kept once (FR-005).
create function public.answer_alerts(
  p_alerts_on boolean, p_frequency text, p_daily_time time, p_badge_on boolean, p_time_zone text
)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  perform public.set_alerts(p_alerts_on, p_frequency, p_daily_time, p_badge_on, p_time_zone);
  update public.reader_alerts
    set answered_at = now()
    where owner_id = (select auth.uid()) and answered_at is null;
end;
$$;
revoke execute on function public.answer_alerts(boolean, text, time, boolean, text) from public, anon;
grant execute on function public.answer_alerts(boolean, text, time, boolean, text) to authenticated;

-- Adds or refreshes this device. An endpoint another account held moves to the caller, so one
-- device never alerts two accounts (data-model.md).
create function public.register_alert_device(
  p_device_key text, p_platform text, p_endpoint text, p_p256dh text, p_auth text
)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
begin
  if uid is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  if p_device_key is null or p_device_key !~ '^[A-Za-z0-9_-]{16,64}$' then
    raise exception 'bad device key' using errcode = '22023';
  end if;
  if p_platform is null or p_platform not in ('web', 'android', 'desktop') then
    raise exception 'unknown alert platform' using errcode = '22023';
  end if;
  if p_endpoint is not null then
    delete from public.alert_devices
      where endpoint = p_endpoint and not (owner_id = uid and device_key = p_device_key);
  end if;
  begin
    insert into public.alert_devices (owner_id, device_key, platform, endpoint, p256dh, auth)
    values (uid, p_device_key, p_platform, p_endpoint, p_p256dh, p_auth)
    on conflict (owner_id, device_key) do update
      set platform = excluded.platform,
          endpoint = excluded.endpoint,
          p256dh = excluded.p256dh,
          auth = excluded.auth,
          last_seen_at = now(),
          failed_at = null;
  exception when check_violation then
    raise exception 'address does not match the platform' using errcode = '22023';
  end;
end;
$$;
revoke execute on function public.register_alert_device(text, text, text, text, text) from public, anon;
grant execute on function public.register_alert_device(text, text, text, text, text) to authenticated;

create function public.remove_alert_device(p_device_key text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
begin
  if uid is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  delete from public.alert_devices where owner_id = uid and device_key = p_device_key;
end;
$$;
revoke execute on function public.remove_alert_device(text) from public, anon;
grant execute on function public.remove_alert_device(text) to authenticated;

-- 4. Functions for the alerts worker (service role only) -----------------------------------

-- Unread newsletters by the feed's rule (spec 059, 061, 103): each sender's 2 newest letters that
-- the reader has not hidden, unread in the app. Same as the newsletter sum of feed_unread_counts().
create function public.alert_unread_count(p_owner uuid)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::integer
  from (
    select (s.item_id is not null) as is_read,
      row_number() over (partition by i.sender_id order by i.feed_time desc, i.id desc) as rank
    from public.items i
    join public.item_ranks rk on rk.item_id = i.id
    left join public.reader_item_state s on s.item_id = i.id and s.owner_id = p_owner
    where i.platform = 'newsletter'
      and i.owner_id = p_owner
      and not exists (
        select 1 from public.reader_hidden_items h where h.item_id = i.id and h.owner_id = p_owner
      )
  ) l
  where l.rank <= 2 and not l.is_read;
$$;

-- Readers due an alert now (research R3): alerts on, a working device, at least one unread
-- newsletter, a newsletter that arrived since the last alert, and an open frequency window.
-- As they arrive: no alert in the last hour. Fixed times: the latest slot at or before now (in the
-- reader's time zone) is after the last alert and less than 20 minutes old (two worker runs).
create function public.alerts_due(p_now timestamptz default now())
returns table (owner_id uuid, unread integer, badge boolean)
language sql
stable
security definer
set search_path = ''
as $$
  with r as (
    select a.owner_id, a.frequency, a.daily_time, a.badge_on, a.time_zone, a.last_alert_at,
      (p_now at time zone a.time_zone) as local_now
    from public.reader_alerts a
    where a.alerts_on
      and exists (
        select 1 from public.alert_devices d
        where d.owner_id = a.owner_id and d.failed_at is null
          and (d.platform = 'desktop' or d.endpoint is not null)
      )
  ),
  w as (
    select r.*,
      (select max(x.slot) from (
        select (r.local_now::date - k.days) + t.at as slot
        from unnest(case r.frequency
                      when 'few' then array['09:00', '13:00', '18:00']::time[]
                      else array[r.daily_time] end) as t(at),
             generate_series(0, 1) as k(days)
      ) x where x.slot <= r.local_now) as slot_local
    from r
  )
  select w.owner_id, c.n, w.badge_on
  from w
  cross join lateral (select public.alert_unread_count(w.owner_id) as n) c
  where c.n >= 1
    and exists (
      select 1 from public.items i
      where i.owner_id = w.owner_id and i.platform = 'newsletter'
        and i.created_at > coalesce(w.last_alert_at, '-infinity'::timestamptz)
    )
    and case w.frequency
      when 'arrival' then w.last_alert_at is null or w.last_alert_at <= p_now - interval '60 minutes'
      else (w.slot_local at time zone w.time_zone) > coalesce(w.last_alert_at, '-infinity'::timestamptz)
        and p_now - (w.slot_local at time zone w.time_zone) < interval '20 minutes'
    end;
$$;

create function public.alert_targets(p_owners uuid[])
returns setof public.alert_devices
language sql
stable
security definer
set search_path = ''
as $$
  select d.* from public.alert_devices d
  where d.owner_id = any (p_owners) and d.failed_at is null and d.endpoint is not null
  order by d.owner_id, d.created_at;
$$;

create function public.record_alert(p_owner uuid, p_count integer, p_at timestamptz)
returns void
language sql
volatile
security definer
set search_path = ''
as $$
  update public.reader_alerts
    set last_alert_at = p_at, last_alert_count = p_count
    where owner_id = p_owner;
$$;

create function public.mark_alert_device_failed(p_id uuid, p_at timestamptz)
returns void
language sql
volatile
security definer
set search_path = ''
as $$
  update public.alert_devices set failed_at = p_at where id = p_id;
$$;

revoke execute on function public.alert_unread_count(uuid) from public, anon, authenticated;
revoke execute on function public.alerts_due(timestamptz) from public, anon, authenticated;
revoke execute on function public.alert_targets(uuid[]) from public, anon, authenticated;
revoke execute on function public.record_alert(uuid, integer, timestamptz) from public, anon, authenticated;
revoke execute on function public.mark_alert_device_failed(uuid, timestamptz) from public, anon, authenticated;
grant execute on function public.alert_unread_count(uuid) to service_role;
grant execute on function public.alerts_due(timestamptz) to service_role;
grant execute on function public.alert_targets(uuid[]) to service_role;
grant execute on function public.record_alert(uuid, integer, timestamptz) to service_role;
grant execute on function public.mark_alert_device_failed(uuid, timestamptz) to service_role;

-- 5. Setup step 5 and the worker's service name ----------------------------------------------

alter table public.reader_settings drop constraint reader_settings_onboarding_step_check;
alter table public.reader_settings
  add constraint reader_settings_onboarding_step_check check (onboarding_step between 1 and 5);

create or replace function public.set_onboarding(p_state text, p_step smallint default null)
returns void
language plpgsql
volatile
security invoker
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
begin
  if uid is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  if p_state is null or p_state not in ('not_started', 'in_progress', 'finished', 'skipped') then
    raise exception 'unknown onboarding state' using errcode = '22023';
  end if;
  if (p_state = 'in_progress') <> (p_step is not null) or (p_step is not null and p_step not between 1 and 5) then
    raise exception 'a step from 1 to 5 goes with in_progress only' using errcode = '22023';
  end if;
  insert into public.reader_settings (owner_id, onboarding_state, onboarding_step, onboarding_updated_at)
  values (uid, p_state, p_step, now())
  on conflict (owner_id) do update
    set onboarding_state = excluded.onboarding_state,
        onboarding_step = excluded.onboarding_step,
        onboarding_updated_at = excluded.onboarding_updated_at;
end;
$$;

alter domain public.service_name drop constraint service_name_check;
alter domain public.service_name add constraint service_name_check
  check (value in ('news', 'gmail', 'bluesky', 'admin', 'alerts'));
