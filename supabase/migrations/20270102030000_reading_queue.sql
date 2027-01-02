-- Spec 149 (#274): the reading queue. What a reader wants to read next, in the order they chose.
-- An item leaves the queue once it is read or hidden. Queuing is not saving: saved marks,
-- collections, the feed's order and Gmail are never touched.
-- Schemas: packages/contracts/schemas (reader-queue-item 1.0.0, feed-entry 3.9.0).
-- Rules: specs/149-reading-queue/data-model.md and contracts/database.md.

-- 1. The queue ---------------------------------------------------------------------------------

create table public.reader_queue_items (
  owner_id uuid not null references auth.users (id) on delete cascade,
  item_id uuid not null references public.items (id) on delete cascade,
  -- The order, lowest first. Left out, the item goes to the end: the default says "last", and the
  -- trigger below turns it into the next number. Undo gives back the old place, and a place
  -- between two others fits without renumbering them.
  place double precision not null default 'infinity',
  added_at timestamptz not null default clock_timestamp(),
  primary key (owner_id, item_id)
);
create index reader_queue_items_order_idx on public.reader_queue_items (owner_id, place);
create index reader_queue_items_item_idx on public.reader_queue_items (item_id);
alter table public.reader_queue_items enable row level security;
revoke all on table public.reader_queue_items from anon, authenticated;
grant select, insert, delete on public.reader_queue_items to authenticated;
grant update (place) on public.reader_queue_items to authenticated;
create policy reader_queue_items_select on public.reader_queue_items for select to authenticated
  using (owner_id = (select auth.uid()));
-- News and the reader's own newsletters, like saving (spec 108).
create policy reader_queue_items_insert on public.reader_queue_items for insert to authenticated
  with check (
    owner_id = (select auth.uid())
    and exists (
      select 1 from public.items i
      where i.id = item_id
        and (
          i.platform = 'news'
          or (i.platform = 'newsletter' and i.owner_id = (select auth.uid()))
        )
    )
  );
create policy reader_queue_items_update on public.reader_queue_items for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));
create policy reader_queue_items_delete on public.reader_queue_items for delete to authenticated
  using (owner_id = (select auth.uid()));

comment on table public.reader_queue_items is
  'What a reader wants to read next, in order (spec 149). Reading or hiding an item removes it.';

-- 2. A new item goes to the end ----------------------------------------------------------------

create function public.reader_queue_items_before_insert() returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if new.place is null or new.place = 'infinity' then
    select coalesce(max(q.place), 0) + 1 into new.place
    from public.reader_queue_items q
    where q.owner_id = new.owner_id;
  end if;
  return new;
end;
$$;
revoke execute on function public.reader_queue_items_before_insert() from public, anon, authenticated;
create trigger reader_queue_items_before_insert before insert on public.reader_queue_items
  for each row execute function public.reader_queue_items_before_insert();

-- 3. Reading or hiding an item takes it out ------------------------------------------------------

-- Fires only when a read or hidden mark is new, so an item queued to read again stays until the
-- reader finishes it. Runs as the owner of the data: the Gmail worker also marks items read.
create function public.leave_queue_after_mark() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.reader_queue_items q
  where q.owner_id = new.owner_id and q.item_id = new.item_id;
  return null;
end;
$$;
revoke execute on function public.leave_queue_after_mark() from public, anon, authenticated;
create trigger reader_item_state_leave_queue after insert on public.reader_item_state
  for each row execute function public.leave_queue_after_mark();
create trigger reader_hidden_items_leave_queue after insert on public.reader_hidden_items
  for each row execute function public.leave_queue_after_mark();

-- 4. Saving a new order --------------------------------------------------------------------------

-- The given items first, in the order given, then any the caller didn't know about (added on
-- another device) in the order they had.
create function public.reorder_queue(p_items uuid[]) returns void
language sql
security invoker
set search_path = ''
as $$
  with given as (
    select g.item_id, min(g.n) as n
    from unnest(p_items) with ordinality as g (item_id, n)
    group by g.item_id
  ),
  numbered as (
    select q.item_id,
      row_number() over (order by given.n nulls last, q.place, q.added_at, q.item_id) as n
    from public.reader_queue_items q
    left join given on given.item_id = q.item_id
    where q.owner_id = (select auth.uid())
  )
  update public.reader_queue_items q
  set place = numbered.n
  from numbered
  where q.owner_id = (select auth.uid()) and q.item_id = numbered.item_id;
$$;
revoke execute on function public.reorder_queue(uuid[]) from public, anon;
grant execute on function public.reorder_queue(uuid[]) to authenticated;

-- 5. The queue as cards --------------------------------------------------------------------------

create view public.queue_entries with (security_invoker = true) as
select r.*, q.place as queue_place, q.added_at as queued_at
from public.reader_queue_items q
join public.reader_items r on r.id = q.item_id
where q.owner_id = (select auth.uid());
revoke all on public.queue_entries from anon, authenticated;
grant select on public.queue_entries to authenticated;

-- 6. "Queue" is the built-in collection's name ---------------------------------------------------

-- A trigger, not a check constraint: a reader who already has a collection called Queue keeps it.
create function public.reader_collections_reserve_queue() returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if lower(new.name) = 'queue' and (tg_op = 'INSERT' or lower(old.name) <> 'queue') then
    raise exception 'Queue is a built-in collection' using errcode = '23514';
  end if;
  return new;
end;
$$;
revoke execute on function public.reader_collections_reserve_queue() from public, anon, authenticated;
create trigger reader_collections_reserve_queue before insert or update of name
  on public.reader_collections
  for each row execute function public.reader_collections_reserve_queue();
