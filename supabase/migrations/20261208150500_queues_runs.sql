-- Data contract: queues and run records. Service role only; no policy for anon or authenticated.

create table public.enrichment_queue (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.items (id) on delete cascade,
  kind public.enrichment_kind not null default 'open_graph',
  domain text not null check (length(domain) between 1 and 253),
  status public.enrichment_status not null default 'pending',
  attempts integer not null default 0 check (attempts >= 0),
  next_attempt_at timestamptz not null default now(),
  last_error text check (length(last_error) <= 2000),
  created_at timestamptz not null default now(),
  unique (item_id, kind)
);
create index enrichment_queue_domain_idx on public.enrichment_queue (domain, next_attempt_at)
  where status in ('pending', 'failed');

create table public.worker_runs (
  id uuid primary key default gen_random_uuid(),
  service public.service_name not null,
  instance text not null check (length(instance) between 1 and 200),
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  status public.worker_run_status not null default 'running',
  items_seen integer not null default 0 check (items_seen >= 0),
  items_written integer not null default 0 check (items_written >= 0),
  error_summary text check (length(error_summary) <= 2000)
);
create index worker_runs_started_idx on public.worker_runs (service, started_at desc);

create table public.feed_runs (
  id uuid primary key default gen_random_uuid(),
  feed_id uuid not null references public.feeds (id) on delete cascade,
  worker_run_id uuid references public.worker_runs (id) on delete set null,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  status public.feed_run_status not null,
  http_status integer check (http_status between 100 and 599),
  item_count integer not null default 0 check (item_count >= 0),
  new_item_count integer not null default 0 check (new_item_count >= 0),
  latency_ms integer check (latency_ms >= 0),
  error_message text check (length(error_message) <= 2000)
);
create index feed_runs_feed_idx on public.feed_runs (feed_id, started_at desc);
create index feed_runs_worker_idx on public.feed_runs (worker_run_id) where worker_run_id is not null;

create table public.pipeline_errors (
  id uuid primary key default gen_random_uuid(),
  fingerprint text not null unique check (fingerprint ~ '^[0-9a-f]{64}$'),
  service public.service_name not null,
  error_type text not null check (length(error_type) between 1 and 300),
  top_frame text not null check (length(top_frame) between 1 and 500),
  message text not null check (length(message) <= 2000),
  traceback text not null check (length(traceback) <= 60000),
  occurrences integer not null default 1 check (occurrences >= 1),
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  last_fired_at timestamptz,
  triage_status public.error_triage_status not null default 'new',
  pr_url public.http_url
);

alter table public.enrichment_queue enable row level security;
alter table public.worker_runs enable row level security;
alter table public.feed_runs enable row level security;
alter table public.pipeline_errors enable row level security;
revoke all on table public.enrichment_queue, public.worker_runs, public.feed_runs, public.pipeline_errors
  from anon, authenticated;

-- Insert or count up an error by fingerprint; a fixed error that comes back is reopened.
create function public.record_pipeline_error(
  p_fingerprint text, p_service public.service_name, p_error_type text, p_top_frame text,
  p_message text, p_traceback text
) returns public.pipeline_errors
language plpgsql
security definer
set search_path = ''
as $$
declare
  result public.pipeline_errors;
begin
  insert into public.pipeline_errors (fingerprint, service, error_type, top_frame, message, traceback)
    values (p_fingerprint, p_service, p_error_type, p_top_frame, left(p_message, 2000), left(p_traceback, 60000))
  on conflict (fingerprint) do update set
    occurrences = public.pipeline_errors.occurrences + 1,
    last_seen_at = now(),
    message = excluded.message,
    traceback = excluded.traceback,
    triage_status = case when public.pipeline_errors.triage_status = 'fixed' then 'reopened'
                         else public.pipeline_errors.triage_status end
  returning * into result;
  return result;
end;
$$;
revoke execute on function public.record_pipeline_error(text, public.service_name, text, text, text, text)
  from public, anon, authenticated;

-- Claim loops: due rows are leased by pushing next_poll_at forward, so parallel workers never share a row.
create function public.claim_due_feeds(batch_size integer, lease interval)
returns setof public.feeds
language sql
security definer
set search_path = ''
as $$
  with due as (
    select id from public.feeds
    where active and coalesce(next_poll_at, '-infinity') <= now()
    order by next_poll_at nulls first
    limit batch_size
    for update skip locked
  )
  update public.feeds f set next_poll_at = now() + lease
  from due where f.id = due.id
  returning f.*;
$$;

create function public.claim_due_bluesky_follows(batch_size integer, lease interval)
returns setof public.bluesky_follows
language sql
security definer
set search_path = ''
as $$
  with due as (
    select id from public.bluesky_follows
    where selected and coalesce(next_poll_at, '-infinity') <= now()
    order by next_poll_at nulls first
    limit batch_size
    for update skip locked
  )
  update public.bluesky_follows f set next_poll_at = now() + lease
  from due where f.id = due.id
  returning f.*;
$$;
revoke execute on function public.claim_due_feeds(integer, interval),
  public.claim_due_bluesky_follows(integer, interval) from public, anon, authenticated;
