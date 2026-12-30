-- Spec 142: a main topic that the bar's specific topics already cover is left out of the bar
-- (issue 259: "War" beside "Conflict and war"). Only open_topic_bar() changes.

create or replace function public.open_topic_bar()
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
  c_bar_places constant integer := 10;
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
  v_shown text[];
  v_covered text[];
  v_row record;
begin
  if v_uid is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(v_uid::text, 121));
  select coalesce(array_agg(f.topic_id order by f.position), '{}') into v_followed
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

  -- Spec 142: a main topic the reader doesn't follow is left out when the specific topics of it in the
  -- bar hold two thirds or more of its items of the last 7 days. The bar draws followed, then busy,
  -- then common topics, 10 at most, before any main topic.
  select (v_followed
      || coalesce((select array_agg(b.id order by s.score desc nulls last, b.id)
           from unnest(v_busy) b(id) left join unnest(v_stats) s on s.id = b.id), '{}')
      || v_common)[1:c_bar_places]
    into v_shown;

  with week as materialized (select f.topics from public.bar_feed(now() - interval '7 days') f),
  narrow as (
    select b.main_code, array_agg(c.code) as codes
    from public.bar_topics b cross join lateral unnest(b.codes) c(code)
    where b.id = any (v_shown) and not b.is_main
    group by b.main_code
  )
  select coalesce(array_agg(x.id), '{}') into v_covered from (
    select m.id from narrow n
    join public.bar_topics m on m.id = n.main_code and m.is_main
    join week w on m.codes && w.topics
    where m.id <> all (v_followed)
    group by m.id, n.codes
    having 3 * count(*) filter (where w.topics && n.codes) >= 2 * count(*)
  ) x;

  return query
    select b.id, 'busy', (row_number() over (order by s.score desc nulls last, b.id))::int
      from unnest(v_busy) b(id) left join unnest(v_stats) s on s.id = b.id
    union all
    select c.id, 'common', c.n::int from unnest(v_common) with ordinality c(id, n)
    union all
    select s.id, 'main', (row_number() over (order by s.items desc, s.name))::int
      from unnest(v_stats) s where s.is_main and s.items > 0 and s.id <> all (v_covered);
end;
$$;
