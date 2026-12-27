-- Spec 128: a newsletter counts as read once it is finished, not when it opens, and one the reader
-- got into stays in the pinned "Unread newsletters" group even when its sender has two newer ones.
-- Schema: packages/contracts/schemas/reader-started-item (1.0.0).
-- Rules: specs/128-finish-before-read/data-model.md and contracts/database.md.

-- 1. The started mark --------------------------------------------------------------------------

create table public.reader_started_items (
  owner_id uuid not null references auth.users (id) on delete cascade,
  item_id uuid not null references public.items (id) on delete cascade,
  started_at timestamptz not null default now(),
  primary key (owner_id, item_id)
);
create index reader_started_items_item_idx on public.reader_started_items (item_id);
alter table public.reader_started_items enable row level security;
revoke all on table public.reader_started_items from anon, authenticated;
-- Written once and never changed or removed, so there is no update or delete.
grant select, insert on public.reader_started_items to authenticated;
create policy reader_started_items_select on public.reader_started_items for select to authenticated
  using (owner_id = (select auth.uid()));
create policy reader_started_items_insert on public.reader_started_items for insert to authenticated
  with check (
    owner_id = (select auth.uid())
    and exists (
      select 1 from public.items i
      where i.id = item_id and i.platform = 'newsletter' and i.owner_id = (select auth.uid())
    )
  );

comment on table public.reader_started_items is
  'Newsletters a reader got into (spec 128): scrolled by a screen or turned a page. How far they got stays on the device.';

-- 2. The pinned rule ---------------------------------------------------------------------------

-- A reader's pinned newsletters: unread, not hidden, from a followed sender, and either among the
-- sender's 2 newest that are not hidden (spec 061) or started (spec 128). The feed's group and the
-- alerts count both read this. Not callable by readers, who go through pinned_newsletter_ids().
create function public.pinned_newsletters_for(p_owner uuid)
returns table (id uuid, feed_time timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select l.id, l.feed_time
  from (
    select i.id, i.feed_time, (s.item_id is not null) as is_read, (st.item_id is not null) as started,
      row_number() over (partition by i.sender_id order by i.feed_time desc, i.id desc) as rank
    from public.items i
    join public.item_ranks rk on rk.item_id = i.id
    join public.newsletter_senders ns on ns.id = i.sender_id and ns.status = 'approved'
    left join public.reader_item_state s on s.item_id = i.id and s.owner_id = p_owner
    left join public.reader_started_items st on st.item_id = i.id and st.owner_id = p_owner
    where i.platform = 'newsletter'
      and i.owner_id = p_owner
      and not exists (
        select 1 from public.reader_hidden_items h where h.item_id = i.id and h.owner_id = p_owner
      )
  ) l
  where not l.is_read and (l.rank <= 2 or l.started);
$$;
revoke execute on function public.pinned_newsletters_for(uuid) from public, anon, authenticated;
grant execute on function public.pinned_newsletters_for(uuid) to service_role;

-- The signed-in reader's pinned newsletters, newest first.
create function public.pinned_newsletter_ids()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select p.id from public.pinned_newsletters_for((select auth.uid())) p
  order by p.feed_time desc, p.id desc
  limit 200;
$$;
revoke execute on function public.pinned_newsletter_ids() from public, anon;
grant execute on function public.pinned_newsletter_ids() to authenticated;

-- Same result as before for the alerts worker, by the rule above.
create or replace function public.alert_unread_count(p_owner uuid)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::integer from public.pinned_newsletters_for(p_owner);
$$;

-- Spec 103's counts, with started newsletters. Same return type; outlets and totals unchanged.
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
      not f.is_read and not f.item_hidden
        and (f.source_kind <> 'newsletter' or coalesce(f.letter_rank <= 2, false) or f.started)
        as unread,
      true as item, f.hidden
    from (
      select v.*,
        case when v.source_kind = 'newsletter' and not v.item_hidden then
          row_number() over (
            partition by v.sender_id, (v.source_kind = 'newsletter' and not v.item_hidden)
            order by v.feed_time desc, v.id desc
          )
        end as letter_rank,
        (st.item_id is not null) as started
      from public.feed_items v
      left join public.reader_started_items st
        on st.item_id = v.id and st.owner_id = (select auth.uid())
    ) f
    union all
    select s.id, null, s.name, 'outlet', false, false,
      not exists (
        select 1 from public.reader_sources rs
        where rs.source_id = s.id and rs.owner_id = (select auth.uid())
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
