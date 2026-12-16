-- Spec 093 rarity-time-credit. Each news item and newsletter gets a ranking time: its feed time
-- plus a credit of 2 hours per halving of its source's posting rate below a reference (48 a day
-- for outlets, 2 a day for newsletters), never below 0 and never above 12 hours. The rate is the
-- source's items in the 30 days up to the item, per day watched (outlets: since their first item,
-- 1 to 30 days; newsletter senders: 30 days). Each outlet and each newsletter sender is its own
-- source. Worked out once, when the item is stored (feed times never change after insert).
-- Contract: item-rank 1.0.0, feed-entry 3.4.0 (rank_time).

create table public.item_ranks (
  item_id uuid primary key references public.items (id) on delete cascade,
  -- Items a day from the item's source; null for items with no credit (Bluesky posts).
  rate double precision check (rate > 0),
  credit_hours double precision not null check (credit_hours >= 0 and credit_hours <= 12),
  rank_time timestamptz not null,
  computed_at timestamptz not null default now()
);
-- The feed pages in this order (feed_items joins every item to its ranking).
create index item_ranks_rank_idx on public.item_ranks (rank_time desc, item_id desc);
-- The per-sender window count (outlets use items_news_feed_idx).
create index items_sender_feed_idx on public.items (sender_id, feed_time)
  where platform = 'newsletter';

alter table public.item_ranks enable row level security;
revoke all on table public.item_ranks from anon, authenticated;
grant select on table public.item_ranks to authenticated;
-- A reader sees the ranking of every item they can see (items' own policies decide, so this runs
-- as the reader); only the database writes rankings. A function, not an inline exists(): the
-- planner turned that into one hashed scan of every item, which made a ranked feed page 50 times
-- slower than a lookup per row on the few rows a page reads.
create function public.item_visible(p_item uuid) returns boolean
language plpgsql
stable
set search_path = ''
as $$
begin
  return exists (select 1 from public.items where id = p_item);
end;
$$;
revoke all on function public.item_visible(uuid) from public, anon;
grant execute on function public.item_visible(uuid) to authenticated;
create policy item_ranks_read on public.item_ranks
  for select to authenticated
  using (public.item_visible(item_id));

-- The credit for a rate (items per day) against a reference rate, in hours.
create function public.rarity_credit(p_rate double precision, p_reference double precision)
returns double precision
language sql
immutable
set search_path = ''
as $$
  select least(12.0, greatest(0.0, 2 * ln(p_reference / p_rate) / ln(2.0)));
$$;

-- Works out (or again) the rankings of the given items from the items stored now, in one pass:
-- each source's stored items near the given ones are counted with a 30-day window, so a bulk
-- insert costs one sort, not one count per item. The given rows ride along in the window flagged
-- (they are also stored, so only stored rows are counted), which needs no join back to them: a
-- join planned from stale statistics right after a bulk insert can go quadratic. News and
-- newsletters get a credit; every other item ranks at its feed time.
create function public.rank_items(p_rows public.items[]) returns void
language sql
security definer
set search_path = ''
as $$
  with targets as materialized (
    select t.id, t.platform, t.feed_time,
      case t.platform when 'news' then t.source_id when 'newsletter' then t.sender_id end as src
    from unnest(p_rows) as t
  ),
  bounds as materialized (
    select platform, src, min(feed_time) - interval '30 days' as lo, max(feed_time) as hi
    from targets
    where src is not null
    group by platform, src
  ),
  pool as (
    select null::uuid as id, b.platform, b.src, i.feed_time, 1 as stored
    from bounds b
    join public.items i
      on b.platform = 'news' and i.platform = 'news' and i.source_id = b.src
     and i.feed_time >= b.lo and i.feed_time <= b.hi
    union all
    select null::uuid, b.platform, b.src, i.feed_time, 1
    from bounds b
    join public.items i
      on b.platform = 'newsletter' and i.platform = 'newsletter' and i.sender_id = b.src
     and i.feed_time >= b.lo and i.feed_time <= b.hi
    union all
    select t.id, t.platform, t.src, t.feed_time, 0
    from targets t
    where t.src is not null
  ),
  counted as (
    select id, platform, src, feed_time,
      sum(stored) over (
        partition by platform, src order by feed_time
        range between interval '30 days' preceding and current row
      ) as n
    from pool
  ),
  -- Worked out once per outlet: the time of its first stored item.
  firsts as materialized (
    select b.src,
      (select i.feed_time from public.items i
        where i.platform = 'news' and i.source_id = b.src
        order by i.feed_time
        limit 1) as first_time
    from bounds b
    where b.platform = 'news'
  ),
  rated as (
    select c.id, c.feed_time,
      greatest(c.n, 1) / (case c.platform
        when 'news' then greatest(1.0, least(30.0,
          extract(epoch from c.feed_time - f.first_time)::double precision / 86400.0))
        else 30.0
      end) as rate,
      case c.platform when 'news' then 48.0 else 2.0 end as reference
    from counted c
    left join firsts f on c.platform = 'news' and f.src = c.src
    where c.id is not null
  ),
  ranked as (
    select id, feed_time, rate, public.rarity_credit(rate, reference) as credit
    from rated
    union all
    select t.id, t.feed_time, null, 0.0
    from targets t
    where t.src is null
  )
  insert into public.item_ranks (item_id, rate, credit_hours, rank_time, computed_at)
  select id, rate, credit, feed_time + credit * interval '1 hour', now()
  from ranked
  on conflict (item_id) do update
    set rate = excluded.rate, credit_hours = excluded.credit_hours,
        rank_time = excluded.rank_time, computed_at = excluded.computed_at;
$$;
revoke all on function public.rank_items(public.items[]) from public, anon, authenticated;

-- Once per insert statement, for every row it stored (every way items are written).
create function public.items_rank() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.rank_items(array(select row(n.*)::public.items from new_items as n));
  return null;
end;
$$;
revoke all on function public.items_rank() from public, anon, authenticated;
create trigger items_rank after insert on public.items
  referencing new table as new_items
  for each statement execute function public.items_rank();

-- Every item already stored, worked out from what is stored now.
select public.rank_items(array(select i from public.items as i));

-- The feed view: same columns and order as spec 081, plus rank_time (the sort key; a Bluesky post
-- ranks at its feed time). Every item has a ranking, so the join is inner and a page ordered by
-- rank_time reads item_ranks_rank_idx with no sort.
create or replace view public.feed_items with (security_invoker = true) as
select
  i.id,
  i.feed_time,
  to_jsonb(i) as item,
  (s.item_id is not null) as is_read,
  s.read_at,
  i.source_id,
  i.sender_id,
  (case i.platform
    when 'news' then coalesce(src.name, '')
    when 'newsletter' then coalesce(ns.display_name, ns.address, '')
    else coalesce(i.author_handle, '')
  end)::text as source_name,
  (case i.platform
    when 'news' then 'outlet'
    when 'newsletter' then 'newsletter'
    else 'bluesky'
  end)::text as source_kind,
  (i.source_id is not null and rs.source_id is null) as hidden,
  (case when i.platform = 'news' then l.avatar_url end)::text as source_avatar_url,
  (case when i.platform = 'newsletter' then (
    select jsonb_agg(
      jsonb_build_object('url', f.url, 'storage_path', ni.storage_path, 'width', f.width, 'height', f.height)
      order by f.position)
    from public.newsletter_featured_images f
    left join public.newsletter_images ni on ni.id = f.image_id
    where f.item_id = i.id
  ) end) as featured_images,
  (hi.item_id is not null) as item_hidden,
  rk.rank_time
from public.items i
left join public.reader_item_state s
  on s.item_id = i.id and s.owner_id = (select auth.uid())
left join public.sources src on src.id = i.source_id
left join public.newsletter_senders ns on ns.id = i.sender_id
left join public.source_logos() l on l.source_id = i.source_id
left join public.reader_sources rs
  on rs.source_id = i.source_id and rs.owner_id = (select auth.uid())
left join public.reader_hidden_items hi
  on hi.item_id = i.id and hi.owner_id = (select auth.uid())
join public.item_ranks rk on rk.item_id = i.id
where i.platform in ('news', 'newsletter', 'bluesky');
