-- Spec 018, Bluesky news ingest: the accounts the news feed reads, the posts that shared each
-- story, per-account run records, the short-link cache and posts awaiting a short-link retry.
-- Schemas: packages/contracts/schemas. Rules: specs/018-bluesky-news-ingest/data-model.md.
-- Additions only; the old feed pipeline is removed by the next migration.

create domain public.account_evidence as text
  check (value in ('domain_handle', 'bluesky_verified', 'unverified'));
create domain public.account_run_status as text
  check (value in ('ok', 'error', 'handle_mismatch'));

-- One Bluesky account ingested for a source. The admin tool writes identity and `active`;
-- the ingest pass writes the reading columns.
create table public.source_accounts (
  id uuid primary key default gen_random_uuid(),
  source_id uuid not null references public.sources (id) on delete cascade,
  did public.did not null unique,
  handle text not null check (length(handle) between 1 and 253 and handle ~ '^[a-z0-9.-]+$'),
  active boolean not null default true,
  evidence public.account_evidence not null,
  checked_at timestamptz not null,
  handle_checked_at timestamptz,
  handle_mismatch_since timestamptz,
  read_through timestamptz,
  next_read_at timestamptz,
  last_success_at timestamptz,
  last_item_at timestamptz,
  consecutive_failures integer not null default 0 check (consecutive_failures >= 0),
  failure_reported boolean not null default false,
  created_at timestamptz not null default now()
);
create index source_accounts_source_idx on public.source_accounts (source_id);

-- One Bluesky post that shared a news item. `author_did` outlives the account row.
create table public.item_posts (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.items (id) on delete cascade,
  account_id uuid references public.source_accounts (id) on delete set null,
  author_did public.did not null,
  uri text not null unique
    check (length(uri) <= 300 and uri ~ '^at://did:[a-z0-9]+:[^/\s]+/app\.bsky\.feed\.post/[^/\s]+$'),
  posted_at timestamptz not null,
  text text not null check (length(text) <= 3000),
  like_count integer not null default 0 check (like_count >= 0),
  repost_count integer not null default 0 check (repost_count >= 0),
  reply_count integer not null default 0 check (reply_count >= 0),
  quote_count integer not null default 0 check (quote_count >= 0),
  counts_read_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index item_posts_item_idx on public.item_posts (item_id, posted_at desc);
create index item_posts_refresh_idx on public.item_posts (counts_read_at);
create index item_posts_account_idx on public.item_posts (account_id) where account_id is not null;

-- One account's outcome in one pass.
create table public.account_runs (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.source_accounts (id) on delete cascade,
  worker_run_id uuid references public.worker_runs (id) on delete set null,
  started_at timestamptz not null,
  finished_at timestamptz not null,
  status public.account_run_status not null,
  http_status integer check (http_status between 100 and 599),
  posts_seen integer not null default 0 check (posts_seen >= 0),
  items_created integer not null default 0 check (items_created >= 0),
  items_updated integer not null default 0 check (items_updated >= 0),
  posts_recorded integer not null default 0 check (posts_recorded >= 0),
  skipped jsonb not null default '{}'::jsonb check (jsonb_typeof(skipped) = 'object'),
  latency_ms integer check (latency_ms >= 0),
  error_message text check (length(error_message) <= 2000)
);
create index account_runs_account_idx on public.account_runs (account_id, started_at desc);
create index account_runs_worker_idx on public.account_runs (worker_run_id) where worker_run_id is not null;

-- A link-shortener address and the first non-shortener address it leads to. Asked once, ever.
create table public.short_links (
  url public.http_url primary key,
  resolved_url public.http_url not null,
  resolved_at timestamptz not null default now()
);

-- A post whose short link could not be resolved yet. The pass retries it for 24 hours.
create table public.pending_posts (
  uri text primary key
    check (length(uri) <= 300 and uri ~ '^at://did:[a-z0-9]+:[^/\s]+/app\.bsky\.feed\.post/[^/\s]+$'),
  account_id uuid not null references public.source_accounts (id) on delete cascade,
  short_url public.http_url not null,
  first_seen_at timestamptz not null default now(),
  attempts integer not null default 1 check (attempts >= 1)
);
create index pending_posts_account_idx on public.pending_posts (account_id);

-- Service role only: no policy for anon or authenticated.
alter table public.source_accounts enable row level security;
alter table public.item_posts enable row level security;
alter table public.account_runs enable row level security;
alter table public.short_links enable row level security;
alter table public.pending_posts enable row level security;
revoke all on table public.source_accounts, public.item_posts, public.account_runs,
  public.short_links, public.pending_posts from anon, authenticated;

-- A news item from Bluesky has no publish time; its sort key is the time of the first post that
-- shared it, which the worker supplies as feed_time. Still never later than first-seen.
create or replace function public.items_before_insert() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.feed_time := least(
    coalesce(new.published_at, new.feed_time, new.first_seen_at), new.first_seen_at);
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

-- Store a batch of accepted posts: the story's item when it is new, the post record when it is
-- new, and the newest card's headline, subhead and image on the item. Repeatable, and safe when
-- two passes overlap (the unique indexes decide). Rows are handled in post order.
create function public.ingest_news_posts(rows jsonb)
returns table (
  post_uri text, news_item_id uuid, item_created boolean, item_updated boolean, post_created boolean
)
language plpgsql
security invoker
set search_path = ''
as $$
declare
  r record;
  v_id uuid;
begin
  for r in
    select x.* from jsonb_to_recordset(coalesce(rows, '[]'::jsonb)) as x(
      source_id uuid, account_id uuid, author_did text, url text, title text, description text,
      image_url text, uri text, posted_at timestamptz, text text, like_count integer,
      repost_count integer, reply_count integer, quote_count integer, counts_read_at timestamptz)
    order by x.posted_at, x.uri
  loop
    v_id := null;
    insert into public.items as i (
      platform, external_id, url, title, description, image_url, source_id, first_seen_at, feed_time)
    values (
      'news', r.url, r.url, r.title, r.description, r.image_url, r.source_id, now(),
      least(r.posted_at, now()))
    on conflict (source_id, external_id) where platform = 'news' do nothing
    returning i.id into v_id;
    item_created := v_id is not null;
    if not item_created then
      select i.id into strict v_id from public.items i
      where i.platform = 'news' and i.source_id = r.source_id and i.external_id = r.url
      for update;
    end if;

    insert into public.item_posts as p (
      item_id, account_id, author_did, uri, posted_at, text, like_count, repost_count,
      reply_count, quote_count, counts_read_at)
    values (
      v_id, r.account_id, r.author_did, r.uri, r.posted_at, coalesce(r.text, ''),
      coalesce(r.like_count, 0), coalesce(r.repost_count, 0), coalesce(r.reply_count, 0),
      coalesce(r.quote_count, 0), r.counts_read_at)
    on conflict (uri) do nothing;
    post_created := found;

    item_updated := false;
    if not item_created and not exists (
      select 1 from public.item_posts p
      where p.item_id = v_id and p.uri <> r.uri and p.posted_at > r.posted_at
    ) then
      update public.items i set
        title = r.title,
        description = coalesce(r.description, i.description),
        image_url = coalesce(r.image_url, i.image_url)
      where i.id = v_id
        and (i.title, i.description, i.image_url) is distinct from
            (r.title, coalesce(r.description, i.description), coalesce(r.image_url, i.image_url));
      item_updated := found;
    end if;

    post_uri := r.uri;
    news_item_id := v_id;
    return next;
  end loop;
end;
$$;

-- Replace the counts of known posts and stamp when they were read. A row without counts (the
-- post is gone from Bluesky) keeps its counts. Returns how many posts matched.
create function public.refresh_post_counts(rows jsonb) returns integer
language sql
security invoker
set search_path = ''
as $$
  with changed as (
    update public.item_posts p set
      like_count = coalesce(x.like_count, p.like_count),
      repost_count = coalesce(x.repost_count, p.repost_count),
      reply_count = coalesce(x.reply_count, p.reply_count),
      quote_count = coalesce(x.quote_count, p.quote_count),
      counts_read_at = x.counts_read_at
    from jsonb_to_recordset(coalesce(rows, '[]'::jsonb)) as x(
      uri text, like_count integer, repost_count integer, reply_count integer,
      quote_count integer, counts_read_at timestamptz)
    where p.uri = x.uri
    returning 1
  )
  select count(*)::integer from changed;
$$;

revoke execute on function public.ingest_news_posts(jsonb), public.refresh_post_counts(jsonb)
  from public, anon, authenticated;
grant execute on function public.ingest_news_posts(jsonb), public.refresh_post_counts(jsonb)
  to service_role;
