-- Spec 121: the topic bar shows followed, busier-than-usual, common and main topics.
-- Schemas: packages/contracts/schemas (bar-topic, followed-topic, topic-pick, topic-pick-kind;
-- reader-settings 1.3.0). Rules: specs/121-follow-topics-bar/data-model.md. Constitution VIII: these are
-- counts of what is in the reader's feed, never of what they opened, and nothing here orders the feed.

-- 1. The topics the bar can show ---------------------------------------------------------------

create table public.bar_topics (
  id text primary key check (id ~ '^([0-9]{8}|[a-z]+(-[a-z]+)*)$' and length(id) <= 40),
  name text not null unique check (length(name) between 1 and 40),
  codes text[] not null check (cardinality(codes) between 1 and 5),
  main_code text not null references public.topics (code),
  inside text references public.bar_topics (id),
  is_main boolean not null
);
create index bar_topics_main_idx on public.bar_topics (main_code);
create index bar_topics_inside_idx on public.bar_topics (inside);
alter table public.bar_topics enable row level security;
revoke all on table public.bar_topics from anon, authenticated;
grant select on public.bar_topics to authenticated;
create policy bar_topics_select on public.bar_topics for select to authenticated using (true);
comment on table public.bar_topics is
  'Topics the bar can show and a reader can follow (spec 121): packages/contracts/data/short-topics.json plus the main topics.';

insert into public.bar_topics (id, name, codes, main_code, inside, is_main)
select t.code, t.reader_name, array[t.code], t.code, null, true from public.topics t where t.level = 1;

-- Generated from packages/contracts/data/short-topics.json (the database job compares the two).
insert into public.bar_topics (id, name, codes, main_code, inside, is_main) values
('movies', 'Movies', '{20000005}', '01000000', null, false),
('music', 'Music', '{20000018}', '01000000', null, false),
('books', 'Books', '{20000013}', '01000000', null, false),
('theater', 'Theater', '{20000029}', '01000000', null, false),
('media', 'Media', '{20000045}', '01000000', null, false),
('economy', 'The economy', '{20000344}', '04000000', null, false),
('markets', 'Markets', '{20000385}', '04000000', null, false),
('personal-finance', 'Personal finance', '{20000287}', '04000000', null, false),
('housing', 'Housing', '{20000235}', '04000000', null, false),
('tech-industry', 'Tech industry', '{20000225}', '04000000', null, false),
('transport', 'Transport', '{20000337}', '04000000', null, false),
('energy', 'Energy', '{20000256}', '04000000', null, false),
('elections', 'Elections', '{20000574}', '11000000', null, false),
('congress', 'Congress', '{20000615}', '11000000', null, false),
('immigration', 'Immigration', '{20000634,20000771}', '11000000', null, false),
('foreign-policy', 'Foreign policy', '{20000638}', '11000000', null, false),
('national-security', 'National security', '{20000598}', '11000000', null, false),
('local-government', 'Local government', '{20000612}', '11000000', null, false),
('taxes', 'Taxes', '{20000620}', '11000000', null, false),
('courts', 'Courts', '{20000107}', '02000000', null, false),
('police', 'Police', '{20000133}', '02000000', null, false),
('ai', 'AI', '{20001298}', '13000000', null, false),
('science', 'Science', '{20000717}', '13000000', null, false),
('diseases', 'Diseases', '{20000446}', '07000000', null, false),
('medicine', 'Medicine', '{20000464}', '07000000', null, false),
('climate', 'Climate', '{20000418}', '06000000', null, false),
('pollution', 'Pollution', '{20000424}', '06000000', null, false),
('wildlife-and-nature', 'Wildlife and nature', '{20000441}', '06000000', null, false),
('food', 'Food', '{20000568,20000335,20000558}', '10000000', null, false),
('travel', 'Travel', '{20000563}', '10000000', null, false),
('wellness', 'Wellness', '{20001339}', '10000000', null, false),
('video-games', 'Video games', '{20000548}', '10000000', null, false),
('football', 'Football', '{20000823}', '15000000', null, false),
('basketball', 'Basketball', '{20000851}', '15000000', null, false),
('baseball', 'Baseball', '{20000849}', '15000000', null, false),
('hockey', 'Hockey', '{20000965}', '15000000', null, false),
('soccer', 'Soccer', '{20001065}', '15000000', null, false),
('family', 'Family', '{20000780}', '14000000', null, false),
('charity', 'Charity', '{20000818}', '14000000', null, false),
('schools', 'Schools', '{20000400}', '05000000', null, false),
('jobs', 'Jobs', '{20000509}', '09000000', null, false),
('war', 'War', '{20000056}', '16000000', null, false),
('holidays', 'Holidays', '{20000690,20000551}', '12000000', null, false),
('celebrities', 'Celebrities', '{20000505}', '08000000', null, false),
('natural-disasters', 'Natural disasters', '{20000151}', '03000000', null, false),
('tv', 'TV', '{20000051}', '01000000', 'media', false),
('trade', 'Trade', '{20000373}', '04000000', 'economy', false),
('space', 'Space', '{20000718}', '13000000', 'science', false);

-- 2. What a reader follows ---------------------------------------------------------------------

create table public.followed_topics (
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  topic_id text not null references public.bar_topics (id) on delete cascade,
  position smallint not null default 1 check (position >= 1),
  created_at timestamptz not null default now(),
  primary key (owner_id, topic_id)
);
create index followed_topics_topic_idx on public.followed_topics (topic_id);
alter table public.followed_topics enable row level security;
revoke all on table public.followed_topics from anon, authenticated;
grant select, delete on public.followed_topics to authenticated;
grant insert (owner_id, topic_id) on public.followed_topics to authenticated;
grant update (position) on public.followed_topics to authenticated;
create policy followed_topics_select on public.followed_topics for select to authenticated
  using (owner_id = (select auth.uid()));
create policy followed_topics_insert on public.followed_topics for insert to authenticated
  with check (owner_id = (select auth.uid()));
create policy followed_topics_update on public.followed_topics for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy followed_topics_delete on public.followed_topics for delete to authenticated
  using (owner_id = (select auth.uid()));
comment on table public.followed_topics is 'Topics a reader follows, in their order (spec 121).';

-- A new follow goes to the end, and there are never more than 10.
create function public.followed_topics_append() returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_count integer;
  v_last smallint;
begin
  perform pg_advisory_xact_lock(hashtextextended(new.owner_id::text, 121));
  if exists (select 1 from public.followed_topics f
             where f.owner_id = new.owner_id and f.topic_id = new.topic_id) then
    return new; -- the key decides: a repeat is refused or ignored by the caller
  end if;
  select count(*), coalesce(max(f.position), 0) into v_count, v_last
    from public.followed_topics f where f.owner_id = new.owner_id;
  if v_count >= 10 then
    raise exception 'followed topics limit' using errcode = '54000';
  end if;
  new.position := v_last + 1;
  return new;
end;
$$;
create trigger followed_topics_append before insert on public.followed_topics
  for each row execute function public.followed_topics_append();

create function public.order_followed_topics(p_topics text[]) returns void
language sql
volatile
security invoker
set search_path = ''
as $$
  update public.followed_topics f set position = o.place
  from (
    select x.topic_id,
      row_number() over (order by array_position(p_topics, x.topic_id) nulls last, x.position, x.created_at) as place
    from public.followed_topics x where x.owner_id = (select auth.uid())
  ) o
  where f.owner_id = (select auth.uid()) and f.topic_id = o.topic_id and f.position <> o.place;
$$;
revoke all on function public.order_followed_topics(text[]) from public, anon;
grant execute on function public.order_followed_topics(text[]) to authenticated;

-- 3. What the bar picked by itself -------------------------------------------------------------

create table public.topic_picks (
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  topic_id text not null references public.bar_topics (id) on delete cascade,
  kind text not null check (kind in ('busy', 'common')),
  started_at timestamptz not null default now(),
  primary key (owner_id, topic_id)
);
create index topic_picks_topic_idx on public.topic_picks (topic_id);
alter table public.topic_picks enable row level security;
revoke all on table public.topic_picks from anon, authenticated;
grant select, insert, update, delete on public.topic_picks to authenticated;
create policy topic_picks_select on public.topic_picks for select to authenticated
  using (owner_id = (select auth.uid()));
create policy topic_picks_insert on public.topic_picks for insert to authenticated
  with check (owner_id = (select auth.uid()));
create policy topic_picks_update on public.topic_picks for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy topic_picks_delete on public.topic_picks for delete to authenticated
  using (owner_id = (select auth.uid()));
comment on table public.topic_picks is
  'Topics the bar now shows a reader by itself, and since when (spec 121). Written by open_topic_bar(), which runs with the reader''s own rights so it counts only what they may see.';

-- 4. Counting ----------------------------------------------------------------------------------

-- How far above usual: items minus usual, over the square root of usual plus one (FR-008).
create function public.bar_topic_score(p_items numeric, p_usual numeric) returns numeric
language sql
immutable
set search_path = ''
as $$
  select (p_items - p_usual) / sqrt(p_usual + 1);
$$;
revoke all on function public.bar_topic_score(numeric, numeric) from public, anon;
grant execute on function public.bar_topic_score(numeric, numeric) to authenticated;

-- The reader's labelled feed items since a time, one per story (the newest), with where each came from.
create function public.bar_feed(p_since timestamptz)
returns table (item_id uuid, feed_time timestamptz, topics text[], origin text)
language sql
stable
security invoker
set search_path = ''
as $$
  select distinct on (coalesce(f.story_group_id, f.id))
    f.id, f.feed_time, f.topics, coalesce(f.source_id::text, f.sender_id::text, f.source_name)
  from public.feed_items f
  where f.feed_time > p_since and not f.hidden and not f.item_hidden and cardinality(f.topics) > 0
  order by coalesce(f.story_group_id, f.id), f.feed_time desc, f.id;
$$;
revoke all on function public.bar_feed(timestamptz) from public, anon;
grant execute on function public.bar_feed(timestamptz) to authenticated;

create function public.bar_topic_counts()
returns table (topic_id text, items integer, recent_items integer)
language sql
stable
security invoker
set search_path = ''
as $$
  select b.id, count(*)::int, (count(*) filter (where f.feed_time > now() - interval '48 hours'))::int
  from public.bar_feed(now() - interval '7 days') f
  join public.bar_topics b on b.codes && f.topics
  group by b.id;
$$;
revoke all on function public.bar_topic_counts() from public, anon;
grant execute on function public.bar_topic_counts() to authenticated;

-- 5. Opening the bar ---------------------------------------------------------------------------

create type public.bar_topic_stat as (
  id text, name text, main_code text, inside text, is_main boolean,
  items integer, origins integer, days integer,         -- the last 7 days
  recent uuid[], recent_from text[], recent_origins integer, before uuid[], -- 48 hours, and 14 days before
  usual numeric, score numeric
);

-- Works out the automatic groups for the signed-in reader, remembers them, and returns them with the
-- main topics. The limits are the constants below.
create function public.open_topic_bar()
returns table (topic_id text, kind text, place integer)
language plpgsql
volatile
security invoker
set search_path = ''
as $$
#variable_conflict use_column
declare
  c_busy_places constant integer := 3;
  c_busy_items constant integer := 8;
  c_busy_score constant numeric := 4;
  c_busy_stay constant interval := '24 hours';
  c_busy_leave_items constant integer := 6;
  c_busy_leave_score constant numeric := 2.4;
  c_common_places constant integer := 4;
  c_common_items constant integer := 12;
  c_common_leave_items constant integer := 9;
  c_common_days constant integer := 4;
  c_sources constant integer := 3;
  c_recent constant timestamptz := now() - interval '48 hours';
  c_before constant timestamptz := now() - interval '16 days';
  c_history constant timestamptz := now() - interval '9 days'; -- 7 days before the 48 hours
  v_uid uuid := (select auth.uid());
  v_stats public.bar_topic_stat[];
  v_ready boolean;
  v_growth numeric;
  v_followed text[];
  v_common text[];
  v_busy text[];
  v_new text[];
  v_row record;
begin
  if v_uid is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(v_uid::text, 121));
  select coalesce(array_agg(f.topic_id), '{}') into v_followed
    from public.followed_topics f where f.owner_id = v_uid;

  with feed as materialized (select * from public.bar_feed(c_before)),
  size as (
    select count(*) filter (where feed_time > c_recent) as recent,
      count(*) filter (where feed_time <= c_recent) as before,
      coalesce(min(feed_time) <= c_history, false) as ready
    from feed
  ),
  counted as (
    select b.id, b.name, b.main_code, b.inside, b.is_main,
      (count(*) filter (where f.feed_time > now() - interval '7 days'))::int as items,
      (count(distinct f.origin) filter (where f.feed_time > now() - interval '7 days'))::int as origins,
      (count(distinct floor(extract(epoch from now() - f.feed_time) / 86400))
        filter (where f.feed_time > now() - interval '7 days'))::int as days,
      coalesce(array_agg(f.item_id order by f.item_id) filter (where f.feed_time > c_recent), '{}') as recent,
      coalesce(array_agg(f.origin order by f.item_id) filter (where f.feed_time > c_recent), '{}') as recent_from,
      (count(distinct f.origin) filter (where f.feed_time > c_recent))::int as recent_origins,
      coalesce(array_agg(f.item_id) filter (where f.feed_time <= c_recent), '{}') as before
    from public.bar_topics b join feed f on b.codes && f.topics
    group by b.id
  ),
  -- Usual: the topic's share of the feed in the 14 days before, times the size of the last 48 hours.
  shared as (
    select c.*, cardinality(c.before) * s.recent::numeric / greatest(s.before, 1) as usual
    from counted c cross join size s
  )
  select (select ready from size), (select recent::numeric / greatest(before, 1) from size),
    coalesce(array_agg(row(s.id, s.name, s.main_code, s.inside, s.is_main, s.items, s.origins, s.days,
      s.recent, s.recent_from, s.recent_origins, s.before, s.usual,
      public.bar_topic_score(cardinality(s.recent), s.usual))::public.bar_topic_stat), '{}')
    into v_ready, v_growth, v_stats
    from shared s;

  -- Common: the best of each main topic. One already shown keeps its place until it falls below 9 items.
  select coalesce(array_agg(id order by items desc, id), '{}') into v_common from (
    select e.id, e.items from (
      select s.id, s.items, p.topic_id is not null as shown,
        row_number() over (partition by s.main_code order by p.topic_id is not null desc, s.items desc, s.id) as nth
      from unnest(v_stats) s
      left join public.topic_picks p on p.owner_id = v_uid and p.topic_id = s.id and p.kind = 'common'
      where not s.is_main and s.id <> all (v_followed) and s.origins >= c_sources and s.days >= c_common_days
        and s.items >= (case when p.topic_id is null then c_common_items else c_common_leave_items end)
    ) e
    where e.nth = 1
    order by e.shown desc, e.items desc, e.id
    limit greatest(0, c_common_places - cardinality(v_followed))
  ) chosen;

  -- Busy topics already shown stay for a day, then while they are still well above usual.
  select coalesce(array_agg(p.topic_id), '{}') into v_busy
  from public.topic_picks p left join unnest(v_stats) s on s.id = p.topic_id
  where p.owner_id = v_uid and p.kind = 'busy'
    and p.topic_id <> all (v_followed) and p.topic_id <> all (v_common)
    and (p.started_at > now() - c_busy_stay
      or (s.score >= c_busy_leave_score and cardinality(s.recent) >= c_busy_leave_items));

  select coalesce(array_agg(s.id), '{}') into v_new from unnest(v_stats) s
  where v_ready and not s.is_main and s.id <> all (v_followed) and s.id <> all (v_common) and s.id <> all (v_busy)
    and cardinality(s.recent) >= c_busy_items and s.recent_origins >= c_sources and s.score >= c_busy_score;

  -- A topic and one inside it: keep the broader one only if it passes without the narrower one's items.
  for v_row in
    select inner_.id as inner_id, outer_.id as outer_id, r.items, r.origins,
      public.bar_topic_score(r.items, b.items * v_growth) as score
    from unnest(v_stats) inner_ join unnest(v_stats) outer_ on outer_.id = inner_.inside
    cross join lateral (
      select count(*) as items, count(distinct x.origin) as origins
      from unnest(outer_.recent, outer_.recent_from) x(item, origin) where x.item <> all (inner_.recent)
    ) r
    cross join lateral (
      select count(*) as items from unnest(outer_.before) x(item) where x.item <> all (inner_.before)
    ) b
    where inner_.id = any (v_new) and outer_.id = any (v_new)
  loop
    v_new := array_remove(v_new, case
      when v_row.items >= c_busy_items and v_row.origins >= c_sources and v_row.score >= c_busy_score
      then v_row.inner_id else v_row.outer_id end);
  end loop;

  -- Fill the places left, the furthest above usual first, skipping mostly the same items.
  for v_row in select s.* from unnest(v_stats) s where s.id = any (v_new) order by s.score desc, s.id loop
    exit when cardinality(v_busy) >= c_busy_places;
    continue when exists (
      select 1 from unnest(v_stats) s
      where s.id = any (v_busy) and (s.inside = v_row.id or s.id = v_row.inside
        or 2 * (select count(*) from unnest(v_row.recent) x where x = any (s.recent)) > cardinality(v_row.recent))
    );
    v_busy := v_busy || v_row.id;
  end loop;

  delete from public.topic_picks p
    where p.owner_id = v_uid and p.topic_id <> all (v_busy) and p.topic_id <> all (v_common);
  insert into public.topic_picks as p (owner_id, topic_id, kind)
    select v_uid, x, 'busy' from unnest(v_busy) x union all select v_uid, x, 'common' from unnest(v_common) x
    on conflict (owner_id, topic_id) do update set kind = excluded.kind, started_at = now()
      where p.kind <> excluded.kind;

  return query
    select b.id, 'busy', (row_number() over (order by s.score desc nulls last, b.id))::int
      from unnest(v_busy) b(id) left join unnest(v_stats) s on s.id = b.id
    union all
    select c.id, 'common', c.n::int from unnest(v_common) with ordinality c(id, n)
    union all
    select s.id, 'main', (row_number() over (order by s.items desc, s.name))::int
      from unnest(v_stats) s where s.is_main and s.items > 0;
end;
$$;
revoke all on function public.open_topic_bar() from public, anon;
grant execute on function public.open_topic_bar() to authenticated;

-- 6. Setup has six steps: welcome, outlets, topics, Gmail, newsletters, alerts ------------------

alter table public.reader_settings drop constraint reader_settings_onboarding_step_check;
alter table public.reader_settings
  add constraint reader_settings_onboarding_step_check check (onboarding_step between 1 and 6);
update public.reader_settings set onboarding_step = onboarding_step + 1 where onboarding_step >= 3;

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
  if (p_state = 'in_progress') <> (p_step is not null) or (p_step is not null and p_step not between 1 and 6) then
    raise exception 'a step from 1 to 6 goes with in_progress only' using errcode = '22023';
  end if;
  insert into public.reader_settings (owner_id, onboarding_state, onboarding_step, onboarding_updated_at)
  values (uid, p_state, p_step, now())
  on conflict (owner_id) do update
    set onboarding_state = excluded.onboarding_state,
        onboarding_step = excluded.onboarding_step,
        onboarding_updated_at = excluded.onboarding_updated_at;
end;
$$;
