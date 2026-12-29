-- Spec 141: trending stories. Bluesky's list of trends, the articles people link to in each, the
-- news sites found that way, and how reading the list is going. No post, handle or account ID of a
-- person is stored. Closed to the API roles: readers and administrators go through functions.

alter domain public.service_name drop constraint service_name_check;
alter domain public.service_name add constraint service_name_check
  check (value in ('news', 'gmail', 'bluesky', 'admin', 'alerts', 'topics', 'trends'));
alter domain public.item_route drop constraint item_route_check;
alter domain public.item_route add constraint item_route_check
  check (value in ('account', 'shares', 'trends'));
create domain public.found_site_state as text
  check (value in ('added', 'waiting', 'dismissed', 'skipped'));
create domain public.trend_error_kind as text check (value in ('gone', 'changed', 'other'));

create table public.trends (
  id uuid primary key default gen_random_uuid(),
  -- Bluesky's trending account and its feed. Bluesky gives the same feed new names and posts.
  key text not null unique check (length(key) between 1 and 300),
  name text not null check (length(name) between 1 and 200),
  created_at timestamptz not null default now(),
  named_at timestamptz not null,
  read_at timestamptz not null,
  missed smallint not null default 0 check (missed >= 0),
  ended_at timestamptz,
  topics text[] not null default '{}',
  outlets smallint not null default 0 check (outlets >= 0),
  same_as uuid references public.trends (id) on delete set null,
  matched_at timestamptz
);
create index trends_live_idx on public.trends (named_at desc) where ended_at is null;
create index trends_same_as_idx on public.trends (same_as) where same_as is not null;

create table public.trend_items (
  trend_id uuid not null references public.trends (id) on delete cascade,
  item_id uuid not null references public.items (id) on delete cascade,
  matches boolean,
  primary key (trend_id, item_id)
);
create index trend_items_item_idx on public.trend_items (item_id);

create table public.found_sites (
  id uuid primary key default gen_random_uuid(),
  host text not null unique
    check (length(host) <= 253 and host ~ '^[a-z0-9-]+(\.[a-z0-9-]+)+$' and host !~ '^www\.'),
  name text check (length(name) between 1 and 200),
  handle text check (length(handle) <= 253),
  bluesky_verified boolean not null default false,
  wikidata_news boolean not null default false,
  clash text check (length(clash) <= 200),
  state public.found_site_state not null,
  source_id uuid references public.sources (id) on delete set null,
  first_seen_at timestamptz not null default now(),
  checked_at timestamptz not null default now(),
  added_at timestamptz
);
create index found_sites_source_idx on public.found_sites (source_id) where source_id is not null;

create table public.trend_health (
  id boolean primary key default true check (id),
  created_at timestamptz not null default now(),
  last_pass_at timestamptz not null,
  last_ok_at timestamptz,
  failing_since timestamptz,
  error_kind public.trend_error_kind,
  last_error text check (length(last_error) <= 2000),
  alerted_at timestamptz,
  list_hash text check (length(list_hash) <= 64),
  list_changed_at timestamptz,
  matched_at timestamptz
);

alter table public.trends enable row level security;
alter table public.trend_items enable row level security;
alter table public.found_sites enable row level security;
alter table public.trend_health enable row level security;
revoke all on table public.trends, public.trend_items, public.found_sites, public.trend_health
  from anon, authenticated;

-- The trends job ----------------------------------------------------------------------------

-- Stores what one read found. A trend's name and articles always come from the same read: a new
-- name starts the trend again. A new article is stored only when its headline is trusted.
create function public.record_trends(p_trends jsonb, p_at timestamptz default now())
returns table (trends_read integer, items_created integer, items_linked integer)
language plpgsql
volatile
security invoker
set search_path = ''
as $$
declare
  t record;
  a record;
  v_trend uuid;
  v_renamed boolean;
  v_item uuid;
  v_items uuid[];
  v_changed integer;
begin
  trends_read := 0;
  items_created := 0;
  items_linked := 0;
  for t in
    select x.* from jsonb_to_recordset(coalesce(p_trends, '[]'::jsonb))
      as x(key text, name text, articles jsonb)
  loop
    select r.name is distinct from t.name into v_renamed from public.trends r where r.key = t.key for update;
    insert into public.trends as r (key, name, named_at, read_at) values (t.key, t.name, p_at, p_at)
    on conflict (key) do update set
      name = excluded.name,
      named_at = case when r.name = excluded.name then r.named_at else excluded.named_at end,
      read_at = excluded.read_at, missed = 0, ended_at = null
    returning r.id into v_trend;
    if v_renamed then
      delete from public.trend_items i where i.trend_id = v_trend;
      update public.trends r set topics = '{}', outlets = 0, same_as = null, matched_at = null
      where r.id = v_trend;
    end if;

    v_items := '{}';
    for a in
      select x.* from jsonb_to_recordset(coalesce(t.articles, '[]'::jsonb)) as x(
        source_id uuid, url text, title text, description text, image_url text,
        shared_at timestamptz, trusted boolean)
      join public.sources s on s.id = x.source_id and s.active
    loop
      -- People share old articles too, and most addresses don't say how old one is.
      continue when a.shared_at < p_at - interval '3 days' or exists (
        select 1 from public.items i
        where i.platform = 'news' and i.source_id = a.source_id and i.external_id = a.url
          and i.feed_time < p_at - interval '3 days');
      select i.id into v_item from public.items i
      where i.platform = 'news' and i.source_id = a.source_id and i.external_id = a.url;
      if v_item is null and a.trusted and not exists (
        select 1 from public.shared_stories h
        where h.source_id = a.source_id and h.url = a.url and h.state = 'removed'
      ) then
        insert into public.items as i (
          platform, external_id, url, title, description, image_url, source_id, first_seen_at, feed_time)
        values (
          'news', a.url, a.url, a.title, a.description, a.image_url, a.source_id, now(),
          least(a.shared_at, now()))
        on conflict (source_id, external_id) where platform = 'news' do nothing
        returning i.id into v_item;
        if v_item is not null then
          insert into public.item_routes (item_id, route) values (v_item, 'trends');
          items_created := items_created + 1;
        end if;
      end if;
      if v_item is not null then
        v_items := v_items || v_item;
      end if;
    end loop;

    delete from public.trend_items i where i.trend_id = v_trend and i.item_id <> all (v_items);
    get diagnostics v_changed = row_count;
    insert into public.trend_items (trend_id, item_id)
    select v_trend, u.id from (select distinct unnest(v_items) as id) u
    on conflict do nothing;
    if found or v_changed > 0 then
      update public.trends r set matched_at = null where r.id = v_trend;
    end if;
    trends_read := trends_read + 1;
    items_linked := items_linked + (select count(*) from public.trend_items i where i.trend_id = v_trend);
  end loop;
  return next;
end;
$$;

-- p_seen: every trend on the list, also one whose posts couldn't be read this time. The others end
-- when they are missing twice in a row, and any trend ends an hour after its last read.
create function public.miss_trends(p_seen text[], p_at timestamptz default now())
returns void
language sql
volatile
security invoker
set search_path = ''
as $$
  update public.trends t set
    missed = case when t.key = any (p_seen) then 0 else t.missed + 1 end,
    ended_at = case
      when t.key <> all (p_seen) and t.missed + 1 >= 2 or t.read_at < p_at - interval '1 hour'
      then p_at end
  where t.ended_at is null;
$$;

-- Trends that can be shown: on the list and read within the hour.
create function public.live_trends(p_at timestamptz default now())
returns setof public.trends
language sql
stable
security invoker
set search_path = ''
as $$
  select t.* from public.trends t
  where t.ended_at is null and t.missed < 2 and t.read_at > p_at - interval '1 hour';
$$;

-- How a pass went. Answers what is wrong, or null. A list that stays the same for 2 hours, and
-- articles nobody matched for 45 minutes, are failures too.
create function public.record_trend_pass(
  p_ok boolean, p_kind text, p_error text, p_list_hash text, p_at timestamptz default now()
)
returns text
language plpgsql
volatile
security invoker
set search_path = ''
as $$
declare
  h public.trend_health;
  v_error text := case when not p_ok then coalesce(nullif(left(p_error, 2000), ''), 'The pass failed') end;
  v_kind text := case when not p_ok then coalesce(p_kind, 'other') end;
begin
  insert into public.trend_health as t (last_pass_at) values (p_at)
  on conflict (id) do update set last_pass_at = excluded.last_pass_at
  returning t.* into h;
  if p_list_hash is not null then
    if h.list_hash is distinct from p_list_hash then
      h.list_hash := p_list_hash;
      h.list_changed_at := p_at;
    elsif v_error is null and h.list_changed_at <= p_at - interval '2 hours' then
      v_error := 'Bluesky''s list of trends has not changed for 2 hours';
      v_kind := 'other';
    end if;
  end if;
  if v_error is null and coalesce(h.matched_at, h.created_at) < p_at - interval '45 minutes'
    and exists (select 1 from public.live_trends(p_at) t where t.created_at < p_at - interval '45 minutes') then
    v_error := 'The topics job has not matched trending articles for 45 minutes';
    v_kind := 'other';
  end if;
  update public.trend_health set
    list_hash = h.list_hash, list_changed_at = h.list_changed_at,
    last_ok_at = case when v_error is null then p_at else last_ok_at end,
    failing_since = case when v_error is not null then coalesce(failing_since, p_at) end,
    error_kind = v_kind, last_error = v_error,
    alerted_at = case when v_error is not null then alerted_at end
  where id;
  return v_error;
end;
$$;

-- New outlets --------------------------------------------------------------------------------

-- Of these sites, the ones that need no check: an outlet has them, also a paused one, or what they
-- are is settled. A skipped site is checked again after 30 days.
create function public.found_sites_known(p_hosts text[], p_at timestamptz default now())
returns setof text
language sql
stable
security invoker
set search_path = ''
as $$
  select h from unnest(p_hosts) h
  where exists (
      select 1 from public.source_domains d
      where d.section = '' and (h = d.host or h like '%.' || d.host))
    or exists (
      select 1 from public.found_sites f
      where f.host = h and (f.state <> 'skipped' or f.checked_at > p_at - interval '30 days'));
$$;

-- How many more outlets may join by themselves today: 20 in any 24 hours.
create function public.found_site_room(p_at timestamptz default now())
returns integer
language sql
stable
security invoker
set search_path = ''
as $$
  select greatest(0, 20 - count(*))::integer from public.found_sites
  where state = 'added' and added_at > p_at - interval '24 hours';
$$;

-- A name without "The", spaces and punctuation, to see that two names are the same.
create function public.plain_name(p_name text)
returns text
language sql
immutable
set search_path = ''
as $$
  select regexp_replace(regexp_replace(lower(coalesce(p_name, '')), '^the\s+', ''), '[^[:alnum:]]', '', 'g');
$$;

-- Decides what becomes of a checked site and records it: added as an outlet when Bluesky and
-- Wikidata both confirm it, it is in English and no outlet looks like it; waiting for an
-- administrator when only one confirms it or it looks like another outlet; otherwise skipped.
-- Answers `later`, and records nothing, when today's room is used up.
create function public.record_found_site(p_site jsonb, p_at timestamptz default now())
returns text
language plpgsql
volatile
security invoker
set search_path = ''
as $$
declare
  s record;
  v_state text;
  v_clash text;
  v_slug text;
  v_source uuid;
begin
  select x.* into s from jsonb_to_record(p_site) as x(
    host text, name text, did text, bluesky_verified boolean, wikidata_news boolean,
    english boolean, clash text);
  if exists (select 1 from public.found_sites_known(array[s.host], p_at)) then
    return 'known';
  end if;
  v_clash := coalesce(s.clash, (
    select o.name from public.sources o
    where public.plain_name(s.name) <> '' and public.plain_name(o.name) = public.plain_name(s.name)
    order by o.name limit 1));
  v_state := case
    when not s.english or not (s.bluesky_verified or s.wikidata_news) then 'skipped'
    when s.bluesky_verified and s.wikidata_news and v_clash is null
      and s.did is not null and public.plain_name(s.name) <> '' then 'added'
    else 'waiting' end;

  if v_state = 'added' then
    -- One at a time, so that two passes can't use the same room.
    perform pg_advisory_xact_lock(hashtext('found_sites'));
    if public.found_site_room(p_at) = 0 then
      return 'later';
    end if;
    begin
      v_slug := left(trim(both '-' from regexp_replace(lower(s.name), '[^a-z0-9]+', '-', 'g')), 90);
      if v_slug = '' or exists (select 1 from public.sources o where o.slug = v_slug) then
        v_slug := left(replace(s.host, '.', '-'), 100);
      end if;
      insert into public.sources (slug, name, homepage_url, domain, paywalled)
      values (v_slug, s.name, 'https://' || s.host, s.host, false)
      returning id into v_source;
      insert into public.source_accounts (source_id, did, handle, evidence, checked_at)
      values (v_source, s.did, s.host, 'domain_handle', p_at);
    exception when unique_violation then  -- its account or address belongs to an outlet
      v_state := 'waiting';
      v_source := null;
      v_clash := (
        select o.name from public.source_accounts a join public.sources o on o.id = a.source_id
        where a.did = s.did);
    end;
  end if;

  insert into public.found_sites as f (
    host, name, handle, bluesky_verified, wikidata_news, clash, state, source_id, first_seen_at,
    checked_at, added_at)
  values (
    s.host, s.name, case when s.bluesky_verified then s.host end, s.bluesky_verified, s.wikidata_news,
    v_clash, v_state, v_source, p_at, p_at, case when v_state = 'added' then p_at end)
  on conflict (host) do update set
    name = excluded.name, handle = excluded.handle, bluesky_verified = excluded.bluesky_verified,
    wikidata_news = excluded.wikidata_news, clash = excluded.clash, state = excluded.state,
    source_id = excluded.source_id, checked_at = excluded.checked_at, added_at = excluded.added_at;
  return v_state;
end;
$$;

-- An outlet an administrator removed doesn't come back by itself. One removed before it had an
-- account was never finished being added.
create function public.keep_outlet_removed()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (select 1 from public.source_accounts a where a.source_id = old.id) then
    insert into public.found_sites as f (host, name, state)
    select d.host, old.name, 'dismissed' from public.source_domains d
    where d.source_id = old.id and d.section = '' and d.belongs
    on conflict (host) do update set state = 'dismissed', checked_at = now();
  end if;
  return old;
end;
$$;
create trigger sources_keep_removed before delete on public.sources
  for each row execute function public.keep_outlet_removed();

-- The topics worker --------------------------------------------------------------------------

-- Every live trend's articles that have a vector, and whether any of them still needs matching.
create function public.trend_match_work(p_model public.topic_model)
returns table (trend_id uuid, name text, named_at timestamptz, open boolean, items jsonb)
language sql
stable
security invoker
set search_path = ''
as $$
  select t.id, t.name, t.named_at, t.matched_at is null or bool_or(ti.matches is null),
    jsonb_agg(jsonb_build_object(
      'item_id', ti.item_id, 'source_id', i.source_id, 'codes', coalesce(l.codes, '{}'),
      'main', l.main_path[1]) order by ti.item_id)
  from public.live_trends() t
  join public.trend_items ti on ti.trend_id = t.id
  join public.items i on i.id = ti.item_id
  join public.topic_vectors v on v.item_id = ti.item_id and v.model = p_model and v.section_index = -1
  left join public.item_topics l on l.item_id = ti.item_id and l.model = p_model
  group by t.id, t.name, t.named_at, t.matched_at;
$$;

-- p_rows: [{trend_id, named_at, seen, matching, topics, same_as}]. What was matched under an earlier
-- name is dropped. An empty list still says that the topics worker looked.
create function public.save_trend_matches(p_rows jsonb, p_at timestamptz default now())
returns void
language plpgsql
volatile
security invoker
set search_path = ''
as $$
declare
  r record;
begin
  for r in
    select x.* from jsonb_to_recordset(coalesce(p_rows, '[]'::jsonb)) as x(
      trend_id uuid, named_at timestamptz, seen uuid[], matching uuid[], topics text[], same_as uuid)
    join public.trends t on t.id = x.trend_id and t.named_at = x.named_at
  loop
    update public.trend_items ti set matches = ti.item_id = any (r.matching)
    where ti.trend_id = r.trend_id and ti.item_id = any (r.seen);
    update public.trends t set
      topics = coalesce(r.topics, '{}'), same_as = r.same_as, matched_at = p_at,
      outlets = (
        select count(distinct i.source_id) from public.trend_items ti
        join public.items i on i.id = ti.item_id
        where ti.trend_id = r.trend_id and ti.matches)
    where t.id = r.trend_id;
  end loop;
  update public.trend_health set matched_at = p_at where id;
end;
$$;

-- The alerts worker --------------------------------------------------------------------------

-- Since when trending stories have been failing, as administrators are told: a failed pass, or no
-- working pass for 30 minutes because the job stopped. No row when all is well, or before the first pass.
create function public.trend_outage(p_now timestamptz default now())
returns table (since timestamptz, error text, kind text, alerted_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(h.failing_since, h.last_ok_at, h.created_at),
    coalesce(h.last_error, 'The trends job has not run'), h.error_kind::text, h.alerted_at
  from public.trend_health h
  where h.failing_since is not null or h.last_pass_at < p_now - interval '30 minutes';
$$;

-- Administrators to tell now: at once when the list is gone or changed, otherwise after 30 minutes
-- without a working pass. Once per outage: a working pass clears alerted_at.
create function public.admin_alerts_due(p_now timestamptz default now())
returns table (owner_id uuid)
language sql
stable
security definer
set search_path = ''
as $$
  select a.user_id
  from public.trend_outage(p_now) o
  cross join public.trend_health h
  cross join public.admins a
  join public.reader_alerts r on r.owner_id = a.user_id and r.alerts_on
  where o.alerted_at is null
    and (o.kind in ('gone', 'changed')
      or coalesce(h.last_ok_at, h.created_at) <= p_now - interval '30 minutes')
    and exists (
      select 1 from public.alert_devices d
      where d.owner_id = a.user_id and d.failed_at is null
        and (d.platform = 'desktop' or d.endpoint is not null))
  order by a.user_id;
$$;

create function public.admin_alert_sent(p_now timestamptz default now())
returns void
language sql
volatile
security definer
set search_path = ''
as $$
  update public.trend_health set alerted_at = p_now where id;
$$;

-- Readers ------------------------------------------------------------------------------------

-- A trend's articles for the signed-in reader, in card order: outlets they follow first, then the
-- others, each newest first. Articles folded with one of them, from outlets the reader follows, come
-- along. Hidden ones are left out.
create function public.reader_trend_items(p_trend uuid)
returns table (item_id uuid, followed boolean, feed_time timestamptz, rank_time timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  with matching as (
    select ti.item_id from public.trend_items ti where ti.trend_id = p_trend and ti.matches
  ),
  folded as (
    select mate.item_id
    from matching m
    join public.story_group_items g on g.item_id = m.item_id and g.model = (select public.topic_shown_model())
    join public.story_group_items mate on mate.group_id = g.group_id and mate.item_id <> m.item_id
    where not exists (
        select 1 from public.story_group_fixes f
        where f.item_id = m.item_id and f.owner_id = (select auth.uid()))
      and public.story_member_visible(mate.item_id)
  )
  select i.id, rs.source_id is not null, i.feed_time, k.rank_time
  from (select m.item_id from matching m union select f.item_id from folded f) u
  join public.items i on i.id = u.item_id
  join public.item_ranks k on k.item_id = i.id
  left join public.reader_sources rs on rs.source_id = i.source_id and rs.owner_id = (select auth.uid())
  where not exists (
    select 1 from public.reader_hidden_items h
    where h.item_id = i.id and h.owner_id = (select auth.uid()));
$$;

-- The live news trends, newest first, with their articles in card order and the first 6 in full.
-- Which section a trend goes in depends on the reader's topics, so the app places them.
create function public.feed_trends()
returns table (
  id uuid, name text, named_at timestamptz, topics text[], outlets integer, newest timestamptz,
  item_ids uuid[], entries jsonb
)
language sql
stable
security definer
set search_path = ''
as $$
  with cards as materialized (
    select t.id, t.name, t.named_at, t.topics, t.outlets::integer as outlets, c.newest, c.item_ids
    from public.live_trends() t
    cross join lateral (
      select max(r.rank_time) as newest,
        array_agg(r.item_id order by r.followed desc, r.feed_time desc, r.item_id) as item_ids
      from public.reader_trend_items(t.id) r
    ) c
    where t.outlets >= 3 and cardinality(c.item_ids) > 0
      and (t.same_as is null or not exists (
        select 1 from public.live_trends() o where o.id = t.same_as and o.outlets >= 3))
      and exists (select 1 from public.reader_sources rs where rs.owner_id = (select auth.uid()))
  ),
  -- Read together: one by one takes ten times as long, and the feed doesn't wait for this answer.
  shown as materialized (
    select f.id, to_jsonb(f) as entry
    from public.feed_items f
    where f.id = any (array(select unnest(k.item_ids[1:6]) from cards k))
  )
  select k.id, k.name, k.named_at, k.topics, k.outlets, k.newest, k.item_ids,
    (select jsonb_agg(s.entry order by e.place)
     from unnest(k.item_ids[1:6]) with ordinality as e(item_id, place)
     join shown s on s.id = e.item_id)
  from cards k
  order by k.named_at desc, k.id;
$$;

-- One trend with every article in full, also after it ended: a list can stay open.
create function public.trend_entries(p_trend uuid)
returns table (id uuid, name text, entries jsonb)
language sql
stable
security definer
set search_path = ''
as $$
  select t.id, t.name, coalesce(
    (select jsonb_agg(to_jsonb(f) order by r.followed desc, r.feed_time desc, r.item_id)
     from public.reader_trend_items(t.id) r join public.feed_items f on f.id = r.item_id), '[]'::jsonb)
  from public.trends t
  where t.id = p_trend and (select auth.uid()) is not null;
$$;

-- Admin -------------------------------------------------------------------------------------

create function public.admin_trend_health()
returns table (since timestamptz, error text, error_id uuid, alerted_at timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.require_admin();
  return query
  select o.since, o.error,
    (select e.id from public.pipeline_errors e where e.service = 'trends'
     order by e.last_seen_at desc limit 1),
    o.alerted_at
  from public.trend_outage() o;
end;
$$;

-- Sites that wait for an administrator, newest first. One that an outlet has by now is settled.
create function public.admin_found_sites()
returns table (
  id uuid, host text, name text, handle text, bluesky_verified boolean, wikidata_news boolean,
  clash text, first_seen_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.require_admin();
  return query
  select f.id, f.host, f.name, f.handle, f.bluesky_verified, f.wikidata_news, f.clash, f.first_seen_at
  from public.found_sites f
  where f.state = 'waiting' and not exists (
    select 1 from public.source_domains d
    where d.section = '' and d.belongs and (f.host = d.host or f.host like '%.' || d.host))
  order by f.first_seen_at desc, f.host;
end;
$$;

create function public.admin_dismiss_found_site(p_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  perform public.require_admin();
  update public.found_sites set state = 'dismissed' where id = p_id and state = 'waiting';
  if not found then
    raise exception 'that site is no longer in the list' using errcode = 'P0002';
  end if;
end;
$$;

-- As in spec 124, with whether the outlet joined by itself.
drop function public.admin_sources();
create function public.admin_sources()
returns table (
  id uuid, slug text, name text, homepage_url text, domain text, paywalled boolean, active boolean,
  created_at timestamptz, item_count bigint, account_count bigint, active_account_count bigint,
  short_links text[], keep_other_sites boolean, share_minimum integer, suggestion_count bigint,
  added_automatically boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.require_admin();
  return query
  select s.id, s.slug, s.name, s.homepage_url::text, s.domain, s.paywalled, s.active, s.created_at,
    (select count(*) from public.items i where i.source_id = s.id and i.platform = 'news'),
    (select count(*) from public.source_accounts a where a.source_id = s.id),
    (select count(*) from public.source_accounts a where a.source_id = s.id and a.active),
    array(select o.host::text from public.outlet_short_links o
      where o.source_id = s.id and o.state = 'confirmed' order by o.host),
    st.keep_other_sites, st.share_minimum::integer,
    (select count(*) from public.domain_suggestions(s.id)),
    exists (select 1 from public.found_sites f where f.source_id = s.id and f.state = 'added')
  from public.sources s
  join public.source_settings st on st.source_id = s.id
  order by s.name;
end;
$$;

-- As in spec 124: a story that a trend added was not posted by its outlet either.
create or replace function public.posted_by_outlet(p_source_id uuid, p_url text)
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select exists (
    select 1 from public.items i
    where i.platform = 'news' and i.source_id = p_source_id and i.external_id = p_url
      and (exists (select 1 from public.item_posts p where p.item_id = i.id)
        or not exists (select 1 from public.item_routes o
                       where o.item_id = i.id and o.route in ('shares', 'trends')))
  );
$$;

revoke all on function public.record_trends(jsonb, timestamptz), public.miss_trends(text[], timestamptz),
  public.live_trends(timestamptz), public.record_trend_pass(boolean, text, text, text, timestamptz),
  public.found_sites_known(text[], timestamptz), public.found_site_room(timestamptz),
  public.plain_name(text), public.record_found_site(jsonb, timestamptz), public.keep_outlet_removed(),
  public.trend_match_work(public.topic_model), public.save_trend_matches(jsonb, timestamptz),
  public.trend_outage(timestamptz), public.admin_alerts_due(timestamptz),
  public.admin_alert_sent(timestamptz), public.reader_trend_items(uuid)
  from public, anon, authenticated;
grant execute on function public.record_trends(jsonb, timestamptz), public.miss_trends(text[], timestamptz),
  public.live_trends(timestamptz), public.record_trend_pass(boolean, text, text, text, timestamptz),
  public.found_sites_known(text[], timestamptz), public.found_site_room(timestamptz),
  public.plain_name(text), public.record_found_site(jsonb, timestamptz),
  public.trend_match_work(public.topic_model), public.save_trend_matches(jsonb, timestamptz),
  public.admin_alerts_due(timestamptz), public.admin_alert_sent(timestamptz) to service_role;
revoke all on function public.feed_trends(), public.trend_entries(uuid), public.admin_trend_health(),
  public.admin_found_sites(), public.admin_dismiss_found_site(uuid), public.admin_sources()
  from public, anon;
grant execute on function public.feed_trends(), public.trend_entries(uuid), public.admin_trend_health(),
  public.admin_found_sites(), public.admin_dismiss_found_site(uuid), public.admin_sources()
  to authenticated;
