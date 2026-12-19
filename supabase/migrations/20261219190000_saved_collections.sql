-- Spec 110 (#204): saved collections, like Instagram's saved feature. Everything a reader saves is
-- in All (the saved marks in reader_saved_items, no row of its own); readers also make named
-- collections, private to them, and file saved items into any number of them.
-- Schemas: packages/contracts/schemas (reader-collection 1.0.0, reader-collection-item 1.0.0,
-- feed-entry 3.7.0). Rules: specs/110-saved-collections/data-model.md and contracts/database.md.
-- Collections never touch read state, hiding, pins, the feed or Gmail.

-- 1. Named collections -----------------------------------------------------------------------

create table public.reader_collections (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  -- Trimmed, 1 to 40 characters, never "All" (the default collection's name), in any case.
  name text not null
    constraint reader_collections_name_check check (
      name = btrim(name) and char_length(name) between 1 and 40 and lower(name) <> 'all'
    ),
  created_at timestamptz not null default now(),
  -- The Saved page lists named collections most recently added-to first.
  last_added_at timestamptz not null default now(),
  constraint reader_collections_id_owner_key unique (id, owner_id)
);
-- Names are unique per reader, ignoring case.
create unique index reader_collections_owner_name_idx
  on public.reader_collections (owner_id, lower(name));
create index reader_collections_order_idx
  on public.reader_collections (owner_id, last_added_at desc, id desc);
alter table public.reader_collections enable row level security;
revoke all on table public.reader_collections from anon, authenticated;
grant select, insert, delete on public.reader_collections to authenticated;
grant update (name) on public.reader_collections to authenticated;
create policy reader_collections_select on public.reader_collections for select to authenticated
  using (owner_id = (select auth.uid()));
create policy reader_collections_insert on public.reader_collections for insert to authenticated
  with check (owner_id = (select auth.uid()));
create policy reader_collections_update on public.reader_collections for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));
create policy reader_collections_delete on public.reader_collections for delete to authenticated
  using (owner_id = (select auth.uid()));

comment on table public.reader_collections is
  'A reader''s named collections of saved items (spec 110). All is not a row: it is every saved mark.';

-- 2. What is in each collection ----------------------------------------------------------------

create table public.reader_collection_items (
  collection_id uuid not null,
  owner_id uuid not null,
  item_id uuid not null,
  -- When it was added: the collection's order, latest first (clock time, so several adds in one
  -- request keep their order).
  added_at timestamptz not null default clock_timestamp(),
  primary key (collection_id, item_id),
  -- Deleting a collection empties it; its items stay saved (in All).
  constraint reader_collection_items_collection_fkey foreign key (collection_id, owner_id)
    references public.reader_collections (id, owner_id) on delete cascade,
  -- Only saved items can be in a collection; unsaving (or the item going) takes it out of all.
  constraint reader_collection_items_saved_fkey foreign key (owner_id, item_id)
    references public.reader_saved_items (owner_id, item_id) on delete cascade
);
create index reader_collection_items_item_idx
  on public.reader_collection_items (owner_id, item_id);
create index reader_collection_items_order_idx
  on public.reader_collection_items (collection_id, added_at desc, item_id desc);
alter table public.reader_collection_items enable row level security;
revoke all on table public.reader_collection_items from anon, authenticated;
grant select, insert, delete on public.reader_collection_items to authenticated;
create policy reader_collection_items_select on public.reader_collection_items for select
  to authenticated using (owner_id = (select auth.uid()));
create policy reader_collection_items_insert on public.reader_collection_items for insert
  to authenticated with check (owner_id = (select auth.uid()));
create policy reader_collection_items_delete on public.reader_collection_items for delete
  to authenticated using (owner_id = (select auth.uid()));

comment on table public.reader_collection_items is
  'Saved items a reader filed into a named collection (spec 110). Unsaving removes them from every collection.';

-- Adding to a collection moves it to the top of the Saved page. Runs as the owner of the data
-- because readers may update only a collection's name.
create function public.reader_collection_items_after_insert() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.reader_collections
  set last_added_at = clock_timestamp()
  where id = new.collection_id and owner_id = new.owner_id;
  return null;
end;
$$;
revoke execute on function public.reader_collection_items_after_insert() from public, anon, authenticated;
create trigger reader_collection_items_after_insert after insert on public.reader_collection_items
  for each row execute function public.reader_collection_items_after_insert();

-- 3. Add to a collection, saving first when needed -------------------------------------------

-- Runs as the reader, so the saved-mark and entry policies apply (news or the reader's own
-- newsletters only, own collections only). Both inserts ignore what is already there.
create function public.add_to_collection(p_collection uuid, p_item uuid) returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  insert into public.reader_saved_items (owner_id, item_id)
  values ((select auth.uid()), p_item)
  on conflict (owner_id, item_id) do nothing;
  insert into public.reader_collection_items (collection_id, owner_id, item_id)
  values (p_collection, (select auth.uid()), p_item)
  on conflict (collection_id, item_id) do nothing;
end;
$$;
revoke execute on function public.add_to_collection(uuid, uuid) from public, anon;
grant execute on function public.add_to_collection(uuid, uuid) to authenticated;

-- 4. Views --------------------------------------------------------------------------------------

-- One collection's cards: every saved_items column plus which collection and when it was added.
create view public.collection_entries with (security_invoker = true) as
select s.*, e.collection_id, e.added_at
from public.reader_collection_items e
join public.saved_items s on s.id = e.item_id;
revoke all on public.collection_entries from anon, authenticated;
grant select on public.collection_entries to authenticated;

-- The Saved page's rows for named collections: name, count and the newest entry as the cover.
create view public.collection_summaries with (security_invoker = true) as
select
  c.id,
  c.name,
  c.created_at,
  c.last_added_at,
  (select count(*) from public.reader_collection_items e where e.collection_id = c.id) as item_count,
  (select to_jsonb(s) from public.reader_collection_items e
    join public.saved_items s on s.id = e.item_id
    where e.collection_id = c.id
    order by e.added_at desc, e.item_id desc
    limit 1) as cover
from public.reader_collections c;
revoke all on public.collection_summaries from anon, authenticated;
grant select on public.collection_summaries to authenticated;
