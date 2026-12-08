-- Data contract: the per-reader feed. Runs with the caller's rights, so item policies decide visibility.

create view public.feed_items with (security_invoker = true) as
select
  i.id,
  i.feed_time,
  to_jsonb(i) as item,
  (s.item_id is not null) as is_read,
  s.read_at
from public.items i
left join public.reader_item_state s
  on s.item_id = i.id and s.owner_id = (select auth.uid())
where
  (i.platform = 'news' and exists (
    select 1 from public.reader_sources rs
    where rs.owner_id = (select auth.uid()) and rs.source_id = i.source_id))
  or i.platform = 'newsletter'
  or i.platform = 'bluesky';

revoke all on public.feed_items from anon, authenticated;
grant select on public.feed_items to authenticated;
