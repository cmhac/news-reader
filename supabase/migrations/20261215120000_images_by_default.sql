-- Spec 081 show-images-by-default. Images load for every approved newsletter sender, so the
-- reader's per-sender "always load remote images" setting is gone (contract: newsletter-sender 2.0.0).
-- Everything that read the column is recreated first; then the column (and its update grant) go.
-- No data to migrate: loading is decided when a letter opens, and the worker's catch-up list now
-- covers every approved sender's unchecked letters from the last days (spec 044).

-- The feed view: same columns and order as spec 062; featured pictures for every newsletter item.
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
  (hi.item_id is not null) as item_hidden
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
where i.platform in ('news', 'newsletter', 'bluesky');

-- The worker's catch-up list: one reader's never-checked letters from the last days, newest first,
-- from approved senders.
create or replace function public.featured_image_backlog(p_owner uuid, p_since timestamptz, p_limit integer)
returns table (item_id uuid, html text)
language sql
stable
security definer
set search_path = ''
as $$
  select b.item_id, b.html
  from public.newsletter_bodies b
  join public.items i on i.id = b.item_id
  join public.newsletter_senders ns on ns.id = i.sender_id
  where b.owner_id = p_owner
    and b.featured_checked_at is null
    and ns.status = 'approved'
    and i.feed_time >= p_since
  order by i.feed_time desc, b.item_id
  limit greatest(p_limit, 0);
$$;

alter table public.newsletter_senders drop column always_load_remote_images;
