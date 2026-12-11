-- Spec 044: newsletter featured images. The Gmail worker records each stored email picture's size,
-- chooses each letter's featured picture(s) for senders set to always load images, and marks the
-- letter checked. The feed shows the choice only while the sender still always loads images.

alter table public.newsletter_images
  add column width integer check (width > 0),
  add column height integer check (height > 0);

alter table public.newsletter_bodies add column featured_checked_at timestamptz;
create index newsletter_bodies_unchecked_idx on public.newsletter_bodies (owner_id)
  where featured_checked_at is null;

create table public.newsletter_featured_images (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.items (id) on delete cascade,
  owner_id uuid not null references auth.users (id) on delete cascade,
  position smallint not null check (position between 1 and 3),
  url text check (url ~ '^https?://\S+$' and length(url) <= 2000),
  image_id uuid references public.newsletter_images (id) on delete cascade,
  width integer not null check (width >= 300),
  height integer not null check (height >= 150),
  created_at timestamptz not null default now(),
  unique (item_id, position),
  check ((url is null) <> (image_id is null)),
  check (width <= 3 * height and 2 * width >= height)
);
create index newsletter_featured_images_owner_idx on public.newsletter_featured_images (owner_id);
create index newsletter_featured_images_image_idx on public.newsletter_featured_images (image_id);

alter table public.newsletter_featured_images enable row level security;
revoke all on table public.newsletter_featured_images from anon, authenticated;
grant select on public.newsletter_featured_images to authenticated;
create policy newsletter_featured_images_select on public.newsletter_featured_images
  for select to authenticated using (owner_id = (select auth.uid()));

-- The feed view gains featured_images (appended last, so the view can be replaced in place).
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
  ) end) as featured_images
from public.items i
left join public.reader_item_state s
  on s.item_id = i.id and s.owner_id = (select auth.uid())
left join public.sources src on src.id = i.source_id
left join public.newsletter_senders ns on ns.id = i.sender_id
left join public.source_logos() l on l.source_id = i.source_id
left join public.reader_hidden_sources h
  on h.source_id = i.source_id and h.owner_id = (select auth.uid())
where i.platform in ('news', 'newsletter', 'bluesky');

-- The worker's catch-up list: one reader's never-checked letters from the last days, newest first,
-- from senders set to always load images.
create function public.featured_image_backlog(p_owner uuid, p_since timestamptz, p_limit integer)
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
    and ns.always_load_remote_images
    and i.feed_time >= p_since
  order by i.feed_time desc, b.item_id
  limit greatest(p_limit, 0);
$$;
revoke all on function public.featured_image_backlog(uuid, timestamptz, integer) from public, anon, authenticated;
grant execute on function public.featured_image_backlog(uuid, timestamptz, integer) to service_role;
