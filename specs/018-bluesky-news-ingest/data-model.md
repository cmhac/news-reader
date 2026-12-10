# Data model: Bluesky news ingest

All of this is made by this feature's own two migrations and schemas (plan, Complexity Tracking). JSON Schema in `packages/contracts/schemas` is written first; the tables below mirror it. Every new table has row-level security on and no grant to `anon` or `authenticated` (service role only), like `feeds` and the run tables today.

## Added

### `source_accounts` (schema `source-account`)

One Bluesky account the news feed ingests for a source. Chris adds and removes rows with the admin tool.

| Column | Type | Rules |
| --- | --- | --- |
| `id` | uuid | primary key |
| `source_id` | uuid | references `sources`, on delete cascade |
| `did` | `public.did` | unique: an account belongs to one source |
| `handle` | text | 1 to 253 characters, stored lower-case |
| `active` | boolean | default true |
| `evidence` | `public.account_evidence` | `domain_handle`, `bluesky_verified` or `unverified` |
| `checked_at` | timestamptz | when the evidence was judged |
| `handle_checked_at` | timestamptz | last time the handle resolved to `did` |
| `handle_mismatch_since` | timestamptz, null | set when the handle resolves elsewhere; the pass skips the account while set |
| `read_through` | timestamptz, null | newest post time handled; only ever raised |
| `next_read_at` | timestamptz, null | backoff after a failure |
| `last_success_at` | timestamptz, null | |
| `last_item_at` | timestamptz, null | time of the newest post that made or updated an item |
| `consecutive_failures` | integer | default 0, never negative |
| `failure_reported` | boolean | default false; true once the 6-failure error entry was written |
| `created_at` | timestamptz | default now |

Index on `(source_id)`. The admin tool writes identity and `active`; the pass writes the reading columns. Neither overwrites the other's columns.

State: readable = `active` and `handle_mismatch_since` is null and (`next_read_at` is null or past).

### `item_posts` (schema `item-post`)

One Bluesky post that shared a news item.

| Column | Type | Rules |
| --- | --- | --- |
| `id` | uuid | primary key |
| `item_id` | uuid | references `items`, on delete cascade |
| `account_id` | uuid, null | references `source_accounts`, on delete set null (removing an account keeps its posts and items) |
| `author_did` | `public.did` | kept after the account row is gone |
| `uri` | text | unique; `at://<did>/app.bsky.feed.post/<key>`, at most 300 characters |
| `posted_at` | timestamptz | the post's time after the clamp in research R7 |
| `text` | text | the post's own text, at most 3,000 characters (Bluesky's limit is 300 graphemes) |
| `like_count`, `repost_count`, `reply_count`, `quote_count` | integer | default 0, never negative |
| `counts_read_at` | timestamptz | when the counts were last read |
| `created_at` | timestamptz | default now |

Indexes: `(item_id, posted_at desc)`; `(counts_read_at)` for the refresh.

### `account_runs` (schema `account-run`)

One account's outcome in one pass; replaces `feed_runs`.

`id`; `account_id` (references `source_accounts`, cascade); `worker_run_id` (references `worker_runs`, set null); `started_at`; `finished_at`; `status` (`public.account_run_status`: `ok`, `error`, `handle_mismatch`); `http_status` (null or 100 to 599); `posts_seen`, `items_created`, `items_updated`, `posts_recorded` (integers, default 0); `skipped` (jsonb object, reason to count; keys limited to the seven reasons); `latency_ms`; `error_message` (at most 2,000 characters). Indexes as on `feed_runs`.

### `short_links` (schema `short-link`)

`url` (text primary key, the short address as found on the card, at most 2,000), `resolved_url` (`public.http_url`, the first non-shortener address, not canonicalised), `resolved_at`.

### `pending_posts` (schema `pending-post`)

A post waiting for a short link: `uri` (text primary key), `account_id` (references `source_accounts`, cascade), `short_url` (text), `first_seen_at` (default now), `attempts` (integer, default 1). Rows older than 24 hours are deleted by the pass.

### Functions

`ingest_news_posts(rows jsonb)` and `refresh_post_counts(rows jsonb)`; see [contracts/database.md](contracts/database.md). Execute granted to `service_role` only.

## Changed

- `items_before_insert`: `feed_time := least(coalesce(new.published_at, new.feed_time, new.first_seen_at), new.first_seen_at)`. A news item from Bluesky has no `published_at` and a supplied `feed_time` (the first post's time).
- `items_before_update` is unchanged: identity, `first_seen_at` and `feed_time` still cannot change, which is exactly FR-019.
- `items`: column `feed_id` and index `items_feed_id_idx` dropped; `items_platform_fields` rewritten without `feed_id`. `insert_items_ignore` recreated without `feed_id`.
- Schema `item-news`: `feed_id` removed. A news item's `external_id` is its canonical link, equal to `url`.
- Contract version: 1.1.0 to 2.0.0.

## Removed

Tables `feeds`, `feed_runs`, `enrichment_queue`. Functions `claim_due_feeds`, `claim_due_enrichment`. Domains `feed_kind`, `feed_run_status`, `enrichment_kind`, `enrichment_status`. Schemas `feed`, `feed-kind`, `feed-entry`, `feed-run`, `feed-run-status`, `enrichment-kind`, `enrichment-queue-entry`, `enrichment-status`, `raw-item-news` (and its branch of `raw-item`), with their fixtures. worker-core: `Fetcher`, `FetchTarget`, `FetchResult`, `FeedRunEntry`, `RunLogger.log_feed_run`, the claim and target-update storage calls, the runner. Exactly which schema files go is settled against the generator in tasks; anything the Gmail worker or the reader's-own-follows shapes use stays.

As built: `feed-entry` stays. It is the row of the reader's feed view (`feed_items`), not part of the old pipeline, so only its fixtures lost the `feed_id` key. `item-news` and `raw-item` went to version 2.0.0 and `packages/contracts/VERSION` to 2.0.0. worker-core also lost the polite HTTP client and the settings only the runner read (`WORKER_BATCH_SIZE`, `WORKER_CONCURRENCY`, `WORKER_LEASE_SECONDS`, `WORKER_LOOP_INTERVAL_SECONDS`, `WORKER_MIN_HOST_INTERVAL_SECONDS`), and its storage protocol was split into `RunStorage` (run records and the error log, used by every worker) and `Storage` (adds `insert_items`, used by the Gmail worker). Dropping `items.feed_id` would have dropped the `items_platform_fields` rule with it, so the migration drops and recreates that rule without the column.

Data deleted by the migration: every item with `platform = 'news'`, every row of `sources` (which removes `reader_sources` rows and, through items, `reader_item_state` rows by cascade), and everything in the dropped tables.

Not touched: `items` of platform `newsletter`, `newsletter_*`, `gmail_accounts`, `google_tokens`, `reader_settings`, `bluesky_accounts`, `bluesky_follows`, `claim_due_bluesky_follows`, `worker_runs`, `pipeline_errors`, `storage_cleanup`, the `feed_items` view.

## In-process types (not stored)

- `Account`: the reading columns of a `source_accounts` row plus the source's `slug` and `domain`.
- `Candidate`: an accepted post before link resolution: `uri`, `author_did`, `posted_at`, `text`, card `link`, `title`, `description`, `image_url`, the four counts.
- `Skip`: one of `repost`, `reply`, `no_link`, `no_link_card`, `invalid_card`, `off_domain`, `unresolved_link`.
- `StoredPost`: what `ingest_news_posts` returned for a row.
- `AccountReport`: `handle`, `source`, `status`, `posts_seen`, `items_created`, `items_updated`, `posts_recorded`, `skipped: dict[Skip, int]`, `off_domain_hosts`, `error`.
- `IngestReport`: the account reports, pending retried and expired, counts refreshed and failed, `stopped_by_budget`, `dry_run`, `aborted`.
