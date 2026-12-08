-- Data contract: newsletter senders (needed by items) and the single items table for all platforms.

create table public.newsletter_senders (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  address text not null check (address ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' and length(address) <= 320),
  display_name text check (length(display_name) <= 200),
  detected_as public.sender_detected_as not null,
  status public.sender_status not null default 'pending',
  first_seen_at timestamptz not null default now(),
  decided_at timestamptz,
  unique (owner_id, address)
);

create table public.items (
  id uuid primary key default gen_random_uuid(),
  platform public.platform not null,
  external_id text not null check (length(external_id) between 1 and 2000),
  url public.http_url not null,
  title text not null check (length(title) between 1 and 3000),
  description text check (length(description) <= 1000),
  image_url public.http_url,
  published_at timestamptz,
  first_seen_at timestamptz not null default now(),
  feed_time timestamptz not null,
  created_at timestamptz not null default now(),
  -- news
  source_id uuid references public.sources (id) on delete cascade,
  feed_id uuid references public.feeds (id) on delete set null,
  -- newsletter
  owner_id uuid references auth.users (id) on delete cascade,
  sender_id uuid references public.newsletter_senders (id) on delete cascade,
  -- bluesky
  author_did public.did,
  author_handle text check (length(author_handle) between 1 and 253),
  post_kind public.post_kind,
  embed jsonb check (
    embed is null
    or (jsonb_typeof(embed) = 'object' and embed ? 'kind' and embed ? 'uri')
  ),
  reposter_did public.did,
  reposter_handle text check (length(reposter_handle) between 1 and 253),
  via_did text generated always as (coalesce(reposter_did, author_did)) stored,
  constraint items_feed_time_not_after_first_seen check (feed_time <= first_seen_at),
  constraint items_platform_fields check (
    (
      platform = 'news'
      and source_id is not null
      and owner_id is null and sender_id is null
      and author_did is null and author_handle is null and post_kind is null and embed is null
      and reposter_did is null and reposter_handle is null
    ) or (
      platform = 'newsletter'
      and owner_id is not null and sender_id is not null
      and source_id is null and feed_id is null
      and author_did is null and author_handle is null and post_kind is null and embed is null
      and reposter_did is null and reposter_handle is null
    ) or (
      platform = 'bluesky'
      and author_did is not null and author_handle is not null and post_kind is not null
      and source_id is null and feed_id is null and owner_id is null and sender_id is null
      and (post_kind = 'repost') = (reposter_did is not null)
      and (post_kind = 'repost') = (reposter_handle is not null)
    )
  )
);

-- One item per story per outlet, per newsletter mail and per post.
create unique index items_news_uniq on public.items (source_id, external_id) where platform = 'news';
create unique index items_newsletter_uniq on public.items (owner_id, external_id) where platform = 'newsletter';
create unique index items_bluesky_uniq on public.items (external_id) where platform = 'bluesky';
-- Feed pages are keyset-paged on (feed_time, id).
create index items_feed_idx on public.items (feed_time desc, id desc);
create index items_news_feed_idx on public.items (source_id, feed_time desc, id desc) where platform = 'news';
create index items_newsletter_feed_idx on public.items (owner_id, feed_time desc, id desc) where platform = 'newsletter';
create index items_bluesky_feed_idx on public.items (via_did, feed_time desc, id desc) where platform = 'bluesky';
create index items_feed_id_idx on public.items (feed_id) where feed_id is not null;
create index items_sender_idx on public.items (sender_id) where sender_id is not null;

-- Sets the sort key on insert: the publish time, or first-seen when unknown, never later than first-seen.
-- Mail from a sender the reader has not approved never becomes an item.
create function public.items_before_insert() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.feed_time := least(coalesce(new.published_at, new.first_seen_at), new.first_seen_at);
  if new.platform = 'newsletter' and not exists (
    select 1 from public.newsletter_senders s
    where s.id = new.sender_id and s.owner_id = new.owner_id and s.status = 'approved'
  ) then
    raise exception 'a newsletter item needs an approved sender of the same reader'
      using errcode = '23514';
  end if;
  return new;
end;
$$;
create trigger items_before_insert before insert on public.items
  for each row execute function public.items_before_insert();

-- An updated article keeps its place: identity and sort key never change after insert.
create function public.items_before_update() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.platform is distinct from old.platform
    or new.source_id is distinct from old.source_id
    or new.owner_id is distinct from old.owner_id
    or new.sender_id is distinct from old.sender_id
    or new.first_seen_at is distinct from old.first_seen_at
    or new.feed_time is distinct from old.feed_time then
    raise exception 'platform, owner, source, first_seen_at and feed_time cannot change after insert'
      using errcode = '23514';
  end if;
  return new;
end;
$$;
create trigger items_before_update before update on public.items
  for each row execute function public.items_before_update();

alter table public.newsletter_senders enable row level security;
alter table public.items enable row level security;

revoke all on table public.newsletter_senders, public.items from anon, authenticated;
grant select on table public.items to authenticated;
grant select on table public.newsletter_senders to authenticated;
-- Readers decide about a sender; the Gmail worker records facts about it.
grant update (status) on table public.newsletter_senders to authenticated;

create policy newsletter_senders_select on public.newsletter_senders
  for select to authenticated using (owner_id = (select auth.uid()));
create policy newsletter_senders_update on public.newsletter_senders
  for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

-- Rejecting a sender deletes that reader's mail from it at once (bodies and images cascade).
create function public.newsletter_senders_before_update() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status is distinct from old.status then
    new.decided_at := now();
  end if;
  return new;
end;
$$;
create trigger newsletter_senders_before_update before update on public.newsletter_senders
  for each row execute function public.newsletter_senders_before_update();

create function public.newsletter_senders_after_update() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status = 'rejected' and old.status is distinct from 'rejected' then
    delete from public.items where sender_id = new.id;
  end if;
  return null;
end;
$$;
create trigger newsletter_senders_after_update after update on public.newsletter_senders
  for each row execute function public.newsletter_senders_after_update();
revoke execute on function public.newsletter_senders_after_update() from public, anon, authenticated;

create policy items_read_news on public.items
  for select to authenticated using (platform = 'news');
create policy items_read_newsletter on public.items
  for select to authenticated using (platform = 'newsletter' and owner_id = (select auth.uid()));
-- The Bluesky read policy is created with bluesky_follows (reader_owned migration).
