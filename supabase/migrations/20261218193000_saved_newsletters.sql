-- Spec 100 (#186): readers save their own newsletters for later and find them on a Saved page.
-- Schemas: packages/contracts/schemas (reader-saved-item 1.0.0, feed-entry 3.5.0).
-- Rules: specs/100-saved-newsletters/data-model.md and contracts/database.md; constitution VIII 4.1.0:
-- a saved newsletter outlives stopping following its sender, for that reader only.
-- Saving is kept apart from reader_item_state (read, which drives Gmail sync) and from hiding.

-- 1. The saved mark ---------------------------------------------------------------------------

create table public.reader_saved_items (
  owner_id uuid not null references auth.users (id) on delete cascade,
  item_id uuid not null references public.items (id) on delete cascade,
  -- When the reader saved it: the Saved page's order, latest first.
  created_at timestamptz not null default now(),
  primary key (owner_id, item_id)
);
create index reader_saved_items_item_idx on public.reader_saved_items (item_id);
create index reader_saved_items_order_idx
  on public.reader_saved_items (owner_id, created_at desc, item_id desc);
alter table public.reader_saved_items enable row level security;
revoke all on table public.reader_saved_items from anon, authenticated;
grant select, insert, delete on public.reader_saved_items to authenticated;
create policy reader_saved_items_select on public.reader_saved_items for select to authenticated
  using (owner_id = (select auth.uid()));
-- Only the reader's own newsletters can be saved (news cannot, spec 100 Assumptions).
create policy reader_saved_items_insert on public.reader_saved_items for insert to authenticated
  with check (
    owner_id = (select auth.uid())
    and exists (
      select 1 from public.items i
      where i.id = item_id and i.platform = 'newsletter' and i.owner_id = (select auth.uid())
    )
  );
create policy reader_saved_items_delete on public.reader_saved_items for delete to authenticated
  using (owner_id = (select auth.uid()));

comment on table public.reader_saved_items is
  'Newsletters a reader saved for later (spec 100). No row means not saved; read and hidden state are separate.';

-- 2. Views ---------------------------------------------------------------------------------------

-- Everything feed_items had (same columns, same order), plus the saved time and whether the
-- newsletter's sender is still followed (false only for a newsletter kept after stopping following).
create view public.reader_items with (security_invoker = true) as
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
  rk.rank_time,
  sv.created_at as saved_at,
  (i.platform <> 'newsletter' or coalesce(ns.status = 'approved', false)) as sender_followed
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
left join public.reader_saved_items sv
  on sv.item_id = i.id and sv.owner_id = (select auth.uid())
join public.item_ranks rk on rk.item_id = i.id
where i.platform in ('news', 'newsletter', 'bluesky');
revoke all on public.reader_items from anon, authenticated;
grant select on public.reader_items to authenticated;

-- The feed: as before, minus newsletters kept from senders the reader stopped following, so the
-- unread counts, pins, mark all read and paging leave them out with no change of their own.
create or replace view public.feed_items with (security_invoker = true) as
select
  r.id, r.feed_time, r.item, r.is_read, r.read_at, r.source_id, r.sender_id, r.source_name,
  r.source_kind, r.hidden, r.source_avatar_url, r.featured_images, r.item_hidden, r.rank_time,
  r.saved_at, r.sender_followed
from public.reader_items r
where r.sender_followed;
grant select on public.feed_items to authenticated;

-- The Saved page: the reader's saved newsletters, followed senders or not.
create view public.saved_items with (security_invoker = true) as
select r.*
from public.reader_items r
where r.saved_at is not null;
revoke all on public.saved_items from anon, authenticated;
grant select on public.saved_items to authenticated;

-- 3. Stopping following keeps saved newsletters ----------------------------------------------

-- Was (spec 090 approval fetch): delete every item of a sender that is rejected or whose approval
-- is undone. Now the reader's saved ones stay (constitution VIII 4.1.0).
create or replace function public.newsletter_senders_after_update() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (new.status = 'rejected' and old.status is distinct from 'rejected')
    or (old.status = 'approved' and new.status is distinct from 'approved') then
    delete from public.items i
    where i.sender_id = new.id
      and not exists (
        select 1 from public.reader_saved_items sv
        where sv.item_id = i.id and sv.owner_id = i.owner_id
      );
    update public.approval_fetches
    set state = 'stopped', finished_at = now(),
      stop_reason = case when new.status = 'rejected' then 'rejected' else 'undone' end
    where sender_id = new.id and state = 'running';
  end if;
  return null;
end;
$$;

-- Unsaving a newsletter kept from a sender the reader no longer follows deletes it: nothing
-- else keeps it (spec 100 FR-012). Runs as the owner of the data, after the reader's own delete.
create function public.reader_saved_items_after_delete() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.items i
  using public.newsletter_senders ns
  where i.id = old.item_id
    and i.platform = 'newsletter'
    and i.owner_id = old.owner_id
    and ns.id = i.sender_id
    and ns.status <> 'approved';
  return null;
end;
$$;
revoke execute on function public.reader_saved_items_after_delete() from public, anon, authenticated;
create trigger reader_saved_items_after_delete after delete on public.reader_saved_items
  for each row execute function public.reader_saved_items_after_delete();
