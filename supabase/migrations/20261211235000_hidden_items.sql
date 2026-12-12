-- Spec 043 (#54): each reader can hide single items from their own feed.
-- Schemas: packages/contracts/schemas (reader-hidden-item, feed-entry).
-- Rules: specs/043-feed-pin-hide-banner/data-model.md and contracts/database.md.
-- Hidden state is kept apart from reader_item_state, whose rows mean "read" and drive Gmail sync.

create table public.reader_hidden_items (
  owner_id uuid not null references auth.users (id) on delete cascade,
  item_id uuid not null references public.items (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (owner_id, item_id)
);
create index reader_hidden_items_item_idx on public.reader_hidden_items (item_id);
alter table public.reader_hidden_items enable row level security;
revoke all on table public.reader_hidden_items from anon, authenticated;
grant select, insert, delete on public.reader_hidden_items to authenticated;
create policy reader_hidden_items_select on public.reader_hidden_items for select to authenticated
  using (owner_id = (select auth.uid()));
create policy reader_hidden_items_insert on public.reader_hidden_items for insert to authenticated
  with check (owner_id = (select auth.uid()));
create policy reader_hidden_items_delete on public.reader_hidden_items for delete to authenticated
  using (owner_id = (select auth.uid()));

comment on table public.reader_hidden_items is
  'Feed items a reader hid from their own feed (spec 043). No row means shown; read state is separate.';

-- The feed view gains item_hidden (appended last, after spec 044's featured_images, so the view can be replaced in place).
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
  (h.source_id is not null) as hidden,
  (case when i.platform = 'news' then l.avatar_url end)::text as source_avatar_url,
  (case when i.platform = 'newsletter' and ns.always_load_remote_images then (
    select jsonb_agg(
      jsonb_build_object('url', f.url, 'storage_path', ni.storage_path, 'width', f.width, 'height', f.height)
      order by f.position)
    from public.newsletter_featured_images f
    left join public.newsletter_images ni on ni.id = f.image_id
    where f.item_id = i.id
  ) end) as featured_images,
  (hi.item_id is not null) as item_hidden
from public.items i
left join public.reader_item_state s
  on s.item_id = i.id and s.owner_id = (select auth.uid())
left join public.sources src on src.id = i.source_id
left join public.newsletter_senders ns on ns.id = i.sender_id
left join public.source_logos() l on l.source_id = i.source_id
left join public.reader_hidden_sources h
  on h.source_id = i.source_id and h.owner_id = (select auth.uid())
left join public.reader_hidden_items hi
  on hi.item_id = i.id and hi.owner_id = (select auth.uid())
where i.platform in ('news', 'newsletter', 'bluesky');

-- Unread counts leave hidden items out (they still count toward a source's total).
create or replace function public.feed_unread_counts()
returns table (
  source_id uuid, sender_id uuid, source_name text, source_kind text, unread bigint, total bigint,
  hidden boolean, avatar_url text
)
language sql
stable
security invoker
set search_path = ''
as $$
  select k.source_id, k.sender_id, max(k.source_name), k.source_kind,
    count(*) filter (where k.unread), count(*) filter (where k.item),
    coalesce(bool_or(k.hidden), false),
    (select l.avatar_url from public.source_logos() l where l.source_id = k.source_id)
  from (
    select f.source_id, f.sender_id, f.source_name, f.source_kind,
      not f.is_read and not f.item_hidden as unread, true as item, f.hidden
    from public.feed_items f
    union all
    select s.id, null, s.name, 'outlet', false, false,
      exists (
        select 1 from public.reader_hidden_sources h
        where h.source_id = s.id and h.owner_id = (select auth.uid())
      )
    from public.sources s
    where s.active
    union all
    select null, ns.id, coalesce(ns.display_name, ns.address), 'newsletter', false, false, false
    from public.newsletter_senders ns
    where ns.owner_id = (select auth.uid()) and ns.status = 'approved'
  ) k
  group by k.source_id, k.sender_id, k.source_kind
  order by k.source_kind, max(k.source_name);
$$;

-- Mark all read leaves hidden items as they are (spec 043 FR-012).
create or replace function public.mark_all_read(p_up_to timestamptz, p_source_id uuid default null, p_sender_id uuid default null)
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
    and not f.item_hidden
    and f.feed_time <= p_up_to
    and (p_source_id is null or f.source_id = p_source_id)
    and (p_sender_id is null or f.sender_id = p_sender_id)
    and (p_source_id is not null or not f.hidden)
  on conflict (owner_id, item_id) do nothing
  returning item_id;
end;
$$;
