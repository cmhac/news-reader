-- Spec 038 (issue #49): outlets show their Bluesky profile picture as a logo.
-- The news worker stores each account's picture; readers see one picture per outlet through
-- source_logos(), because source_accounts stays service-role only (spec 018).

alter table public.source_accounts
  add column avatar_url text
  check (avatar_url is null or (avatar_url ~ '^https://' and char_length(avatar_url) <= 2048));

comment on column public.source_accounts.avatar_url is
  'The account''s Bluesky profile picture (https), written by the news worker; null when it has none.';

-- One logo per active source: its oldest active account that has a picture.
create function public.source_logos()
returns table (source_id uuid, avatar_url text)
language sql
stable
security definer
set search_path = ''
as $$
  select distinct on (a.source_id) a.source_id, a.avatar_url
  from public.source_accounts a
  join public.sources s on s.id = a.source_id
  where s.active and a.active and a.avatar_url is not null
  order by a.source_id, a.created_at, a.id;
$$;
revoke all on function public.source_logos() from public, anon, authenticated;
grant execute on function public.source_logos() to authenticated;

-- The feed view gains the outlet's logo (appended last, so the view can be replaced in place).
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
  (case when i.platform = 'news' then l.avatar_url end)::text as source_avatar_url
from public.items i
left join public.reader_item_state s
  on s.item_id = i.id and s.owner_id = (select auth.uid())
left join public.sources src on src.id = i.source_id
left join public.newsletter_senders ns on ns.id = i.sender_id
left join public.source_logos() l on l.source_id = i.source_id
left join public.reader_hidden_sources h
  on h.source_id = i.source_id and h.owner_id = (select auth.uid())
where i.platform in ('news', 'newsletter', 'bluesky');

-- Unread counts gain the outlet's logo for the Sources page and the feed filter list.
drop function public.feed_unread_counts();
create function public.feed_unread_counts()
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
    select f.source_id, f.sender_id, f.source_name, f.source_kind, not f.is_read as unread,
      true as item, f.hidden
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
revoke all on function public.feed_unread_counts() from public, anon, authenticated;
grant execute on function public.feed_unread_counts() to authenticated;
