-- Spec 103 (#192): a newsletter counts as unread only when it is in its sender's 2 newest
-- newsletters (hidden ones left out of the ranking), the letters the feed's pinned "Unread
-- newsletters" group can hold (spec 061). Same return type as before; outlets and totals unchanged.
-- Order matches the client: real feed time, newest first, ties by id.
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
        and (f.source_kind <> 'newsletter' or coalesce(f.letter_rank <= 2, false)) as unread,
      true as item, f.hidden
    from (
      select v.*,
        case when v.source_kind = 'newsletter' and not v.item_hidden then
          row_number() over (
            partition by v.sender_id, (v.source_kind = 'newsletter' and not v.item_hidden)
            order by v.feed_time desc, v.id desc
          )
        end as letter_rank
      from public.feed_items v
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
