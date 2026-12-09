-- Test fixture only: puts back the shape the database had before spec 018's removal migration
-- (feeds, feed_runs, enrichment_queue, items.feed_id, the two claim functions and their domains),
-- so the removal can be rehearsed on old-version rows inside a transaction that is rolled back.
-- Copied from the original migrations, trimmed to what the removal touches. Never applied anywhere.

create domain public.feed_kind as text check (value in ('rss', 'atom', 'sitemap', 'api'));
create domain public.feed_run_status as text check (value in ('success', 'not_modified', 'error', 'timeout'));
create domain public.enrichment_kind as text check (value in ('open_graph'));
create domain public.enrichment_status as text check (value in ('pending', 'processing', 'done', 'failed'));

create table public.feeds (
  id uuid primary key default gen_random_uuid(),
  source_id uuid not null references public.sources (id) on delete cascade,
  kind public.feed_kind not null,
  url public.http_url not null,
  active boolean not null default true,
  next_poll_at timestamptz
);

alter table public.items drop constraint items_platform_fields;
alter table public.items add column feed_id uuid references public.feeds (id) on delete set null;
alter table public.items add constraint items_platform_fields check (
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
);
create index items_feed_id_idx on public.items (feed_id) where feed_id is not null;

create table public.enrichment_queue (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.items (id) on delete cascade,
  kind public.enrichment_kind not null default 'open_graph',
  domain text not null,
  status public.enrichment_status not null default 'pending',
  attempts integer not null default 0,
  next_attempt_at timestamptz not null default now(),
  unique (item_id, kind)
);

create table public.feed_runs (
  id uuid primary key default gen_random_uuid(),
  feed_id uuid not null references public.feeds (id) on delete cascade,
  worker_run_id uuid references public.worker_runs (id) on delete set null,
  started_at timestamptz not null default now(),
  status public.feed_run_status not null
);

create function public.claim_due_feeds(batch_size integer, lease interval)
returns setof public.feeds language sql security definer set search_path = '' as $$
  update public.feeds f set next_poll_at = now() + lease
  where f.id in (select id from public.feeds where active limit batch_size)
  returning f.*;
$$;

create function public.claim_due_enrichment(
  max_rows integer, lease interval default '10 minutes', entry_kind public.enrichment_kind default 'open_graph'
) returns setof public.enrichment_queue language sql security definer set search_path = '' as $$
  update public.enrichment_queue q set next_attempt_at = now() + lease
  where q.id in (select id from public.enrichment_queue where kind = entry_kind limit max_rows)
  returning q.*;
$$;
