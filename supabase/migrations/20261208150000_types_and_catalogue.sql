-- Data contract: shared value types and the catalogue (sources, feeds).
-- Schemas: packages/contracts/schemas. Rules: specs/007-data-contract/data-model.md.

-- Enumerations are domains over text, so adding a value is a one-line constraint change.
create domain public.platform as text
  check (value in ('news', 'newsletter', 'bluesky'));
create domain public.feed_kind as text
  check (value in ('rss', 'atom', 'sitemap', 'api'));
create domain public.post_kind as text
  check (value in ('original', 'quote', 'repost'));
create domain public.sender_status as text
  check (value in ('pending', 'approved', 'rejected'));
create domain public.sender_detected_as as text
  check (value in ('substack', 'beehiiv', 'keyword', 'other'));
create domain public.feed_run_status as text
  check (value in ('success', 'not_modified', 'error', 'timeout'));
create domain public.worker_run_status as text
  check (value in ('running', 'success', 'error'));
create domain public.service_name as text
  check (value in ('news', 'gmail', 'bluesky', 'admin'));
create domain public.enrichment_kind as text
  check (value in ('open_graph'));
create domain public.enrichment_status as text
  check (value in ('pending', 'processing', 'done', 'failed'));
create domain public.error_triage_status as text
  check (value in ('new', 'triaged', 'pr_open', 'fixed', 'ignored', 'reopened'));
create domain public.theme as text
  check (value in ('system', 'light', 'dark', 'eink'));
create domain public.http_url as text
  check (length(value) <= 2000 and value ~ '^https?://\S+$');
create domain public.did as text
  check (value ~ '^did:[a-z0-9]+:.+');

-- Keeps updated_at current on tables that have it.
create function public.touch_updated_at() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create table public.sources (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]*$' and length(slug) <= 100),
  name text not null check (length(name) between 1 and 200),
  homepage_url public.http_url not null,
  domain text not null check (length(domain) between 1 and 253),
  paywalled boolean not null,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.feeds (
  id uuid primary key default gen_random_uuid(),
  source_id uuid not null references public.sources (id) on delete cascade,
  kind public.feed_kind not null,
  url public.http_url not null,
  active boolean not null default true,
  poll_interval_seconds integer not null default 300 check (poll_interval_seconds >= 60),
  next_poll_at timestamptz,
  etag text,
  last_modified text,
  last_success_at timestamptz,
  last_item_at timestamptz,
  consecutive_failures integer not null default 0 check (consecutive_failures >= 0),
  created_at timestamptz not null default now(),
  unique (source_id, url)
);
create index feeds_due_idx on public.feeds (next_poll_at) where active;

alter table public.sources enable row level security;
alter table public.feeds enable row level security;

-- Every signed-in reader reads the catalogue; only the service role (workers, admin command) writes it.
revoke all on table public.sources, public.feeds from anon, authenticated;
grant select on table public.sources, public.feeds to authenticated;

create policy sources_read on public.sources for select to authenticated using (true);
create policy feeds_read on public.feeds for select to authenticated using (true);
