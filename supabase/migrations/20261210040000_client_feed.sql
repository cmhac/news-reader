-- Spec 023 client feed: every reader sees every outlet's news (no reader_sources condition any
-- more), each feed entry names its source, and the client gets unread counts, "Mark all read"
-- and its Undo. Everything runs with the caller's rights, so the item policies decide visibility.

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
  end)::text as source_kind
from public.items i
left join public.reader_item_state s
  on s.item_id = i.id and s.owner_id = (select auth.uid())
left join public.sources src on src.id = i.source_id
left join public.newsletter_senders ns on ns.id = i.sender_id
where i.platform in ('news', 'newsletter', 'bluesky');

revoke all on public.feed_items from anon, authenticated;
grant select on public.feed_items to authenticated;

-- Unread count per source: every active outlet, every approved sender of the caller, and any
-- other source that has an entry in the caller's feed. Unread may be 0.
create function public.feed_unread_counts()
returns table (source_id uuid, sender_id uuid, source_name text, source_kind text, unread bigint, total bigint)
language sql
stable
security invoker
set search_path = ''
as $$
  select k.source_id, k.sender_id, max(k.source_name), k.source_kind,
    count(*) filter (where k.unread), count(*) filter (where k.item)
  from (
    select f.source_id, f.sender_id, f.source_name, f.source_kind, not f.is_read as unread, true as item
    from public.feed_items f
    union all
    select s.id, null, s.name, 'outlet', false, false
    from public.sources s
    where s.active
    union all
    select null, ns.id, coalesce(ns.display_name, ns.address), 'newsletter', false, false
    from public.newsletter_senders ns
    where ns.owner_id = (select auth.uid()) and ns.status = 'approved'
  ) k
  group by k.source_id, k.sender_id, k.source_kind
  order by k.source_kind, max(k.source_name);
$$;

-- Marks every unread entry up to a time read (optionally for one outlet or one sender) and returns
-- the ids it marked, so the client can undo exactly those.
create function public.mark_all_read(p_up_to timestamptz, p_source_id uuid default null, p_sender_id uuid default null)
returns setof uuid
language plpgsql
volatile
security invoker
set search_path = ''
as $$
begin
  if p_source_id is not null and p_sender_id is not null then
    raise exception 'mark_all_read takes an outlet or a sender, not both' using errcode = '22023';
  end if;
  return query
  insert into public.reader_item_state (owner_id, item_id)
  select (select auth.uid()), f.id
  from public.feed_items f
  where not f.is_read
    and f.feed_time <= p_up_to
    and (p_source_id is null or f.source_id = p_source_id)
    and (p_sender_id is null or f.sender_id = p_sender_id)
  on conflict (owner_id, item_id) do nothing
  returning item_id;
end;
$$;

-- Undo: removes the caller's read rows for the given items (at most 5000) and returns how many.
create function public.mark_items_unread(p_item_ids uuid[])
returns integer
language plpgsql
volatile
security invoker
set search_path = ''
as $$
declare
  n integer;
begin
  if coalesce(cardinality(p_item_ids), 0) > 5000 then
    raise exception 'mark_items_unread takes at most 5000 ids' using errcode = '22023';
  end if;
  delete from public.reader_item_state
  where owner_id = (select auth.uid()) and item_id = any (p_item_ids);
  get diagnostics n = row_count;
  return n;
end;
$$;

revoke all on function public.feed_unread_counts() from public, anon, authenticated;
revoke all on function public.mark_all_read(timestamptz, uuid, uuid) from public, anon, authenticated;
revoke all on function public.mark_items_unread(uuid[]) from public, anon, authenticated;
grant execute on function public.feed_unread_counts() to authenticated;
grant execute on function public.mark_all_read(timestamptz, uuid, uuid) to authenticated;
grant execute on function public.mark_items_unread(uuid[]) to authenticated;
