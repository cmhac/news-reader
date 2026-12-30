-- Spec 142: articles stay in their trend for good. One Bluesky trend can have several names over
-- time, and each name is a trend of its own, so that keeping articles never mixes two stories.

alter table public.trends drop constraint trends_key_key;
alter table public.trends add constraint trends_key_name_key unique (key, name);
create unique index trends_live_key_idx on public.trends (key) where ended_at is null;

-- How many outlets cover a trend now: older articles stay in it, but don't earn it a card.
create function public.trend_outlets(p_trend uuid, p_at timestamptz default now())
returns integer
language sql
stable
security invoker
set search_path = ''
as $$
  select count(distinct i.source_id)::integer from public.trend_items ti
  join public.items i on i.id = ti.item_id
  where ti.trend_id = p_trend and ti.matches and i.feed_time > p_at - interval '24 hours';
$$;
revoke all on function public.trend_outlets(uuid, timestamptz) from public, anon, authenticated;
grant execute on function public.trend_outlets(uuid, timestamptz) to service_role;

-- As in spec 141, but articles are only added, and a new name ends the trend and starts another.
-- A name that comes back goes on with the articles it had.
create or replace function public.record_trends(p_trends jsonb, p_at timestamptz default now())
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
  v_item uuid;
  v_items uuid[];
begin
  trends_read := 0;
  items_created := 0;
  items_linked := 0;
  for t in
    select x.* from jsonb_to_recordset(coalesce(p_trends, '[]'::jsonb))
      as x(key text, name text, articles jsonb)
  loop
    update public.trends r set ended_at = p_at
    where r.key = t.key and r.name <> t.name and r.ended_at is null;
    insert into public.trends as r (key, name, named_at, read_at) values (t.key, t.name, p_at, p_at)
    on conflict (key, name) do update set read_at = excluded.read_at, missed = 0, ended_at = null
    returning r.id into v_trend;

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

    insert into public.trend_items (trend_id, item_id)
    select v_trend, u.id from (select distinct unnest(v_items) as id) u
    on conflict do nothing;
    if found then
      update public.trends r set matched_at = null where r.id = v_trend;
    end if;
    -- Also without a new article: the ones it has get older.
    update public.trends r set outlets = public.trend_outlets(v_trend, p_at) where r.id = v_trend;
    trends_read := trends_read + 1;
    items_linked := items_linked + (select count(*) from public.trend_items i where i.trend_id = v_trend);
  end loop;
  return next;
end;
$$;

-- As in spec 141, counting only outlets that cover the trend now.
create or replace function public.save_trend_matches(p_rows jsonb, p_at timestamptz default now())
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
      outlets = public.trend_outlets(r.trend_id, p_at)
    where t.id = r.trend_id;
  end loop;
  update public.trend_health set matched_at = p_at where id;
end;
$$;

-- As in spec 141, with articles from the last 24 hours first.
create or replace function public.feed_trends()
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
        array_agg(r.item_id order by r.feed_time > now() - interval '24 hours' desc, r.followed desc,
          r.feed_time desc, r.item_id) as item_ids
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
