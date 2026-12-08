# Data model: Data contract

Every table below has a JSON Schema (`x-db.table`) in `packages/contracts/schemas/`, RLS enabled, and ids as `uuid default gen_random_uuid()` unless noted. All timestamps are `timestamptz`. `owner_id` always references `auth.users (id) on delete cascade` and is indexed. "Service" means only the service role (workers, admin command) can write.

## Enumerations (Postgres `text` with CHECK, mirrored as schema `enum`)

| Name | Values |
| --- | --- |
| platform | `news`, `newsletter`, `bluesky` |
| feed kind | `rss`, `atom`, `sitemap`, `api` |
| post kind | `original`, `quote`, `repost` |
| sender status | `pending`, `approved`, `rejected` |
| run status (feed_runs) | `success`, `not_modified`, `error`, `timeout` |
| run status (worker_runs) | `running`, `success`, `error` |
| service | `news`, `gmail`, `bluesky`, `admin` |
| enrichment kind | `open_graph` |
| enrichment status | `pending`, `processing`, `done`, `failed` |
| error triage status | `new`, `triaged`, `pr_open`, `fixed`, `ignored`, `reopened` |
| theme | `system`, `light`, `dark`, `eink` |

## Catalogue (read: every signed-in reader; write: service)

**sources**: `id`, `slug` (unique), `name`, `homepage_url`, `domain`, `paywalled` bool, `active` bool default true, `created_at`.

**feeds**: `id`, `source_id` → sources (cascade), `kind`, `url` (unique per source), `active`, `poll_interval_seconds` int default 300 (check ≥ 60), `next_poll_at` null = due now, `etag`, `last_modified`, `last_success_at`, `last_item_at`, `consecutive_failures` int default 0, `created_at`. Index `(next_poll_at) where active`.

## Items (one table, three platforms)

**items**: `id`, `platform`, `external_id` (guid, message id or post URI), `url`, `title` (headline, newsletter subject, or Bluesky post text, max 3,000), `description` null (feed or Open Graph summary, max 1,000; never article text), `image_url` null, `published_at` null, `first_seen_at` default now(), `feed_time` (set by trigger, immutable, check ≤ first_seen_at), `created_at`.

| Platform | Required | Must be null |
| --- | --- | --- |
| news | `source_id` → sources, `feed_id` → feeds (set null on delete) | `owner_id`, `sender_id`, all Bluesky fields |
| newsletter | `owner_id`, `sender_id` → newsletter_senders (cascade) | `source_id`, `feed_id`, all Bluesky fields |
| bluesky | `author_did`, `author_handle`, `post_kind` | `source_id`, `feed_id`, `owner_id`, `sender_id`; `reposter_did`/`reposter_handle` required iff `post_kind = 'repost'` |

Bluesky also has `embed` (object or null: `{ "kind": "external" | "images" | "record" | "video", "uri", "title"?, "thumb_url"? }`) and generated `via_did = coalesce(reposter_did, author_did)` (`readOnly`). Uniqueness: news `(source_id, external_id)`; newsletter `(owner_id, external_id)`; bluesky `(external_id)`. Indexes: `(feed_time desc, id desc)`, `(source_id, feed_time desc) where platform='news'`, `(owner_id, feed_time desc) where platform='newsletter'`, `(via_did, feed_time desc) where platform='bluesky'`.

Read policy (one policy, so each row is checked once): news for any signed-in reader; newsletter for its owner; Bluesky when the reader has a selected `bluesky_follows` row with the same `did`. No write policy (service only). A newsletter item can be inserted only for a sender that belongs to the same owner and whose status is `approved` (trigger), so mail from other senders is never stored. Updates cannot change `platform`, `source_id`, `owner_id`, `first_seen_at` or `feed_time`.

**newsletter_bodies**: `item_id` pk → items (cascade), `owner_id`, `html` text, `size_bytes`, `created_at`. Owner only.

**newsletter_images**: `id`, `item_id` → items (cascade), `owner_id`, `storage_path` unique, `content_id` null, `content_type`, `size_bytes`. Owner read; AFTER DELETE trigger enqueues `storage_cleanup`.

## Reader-owned (RLS: owner only, select/insert/update/delete as stated)

| Table | Columns (beyond `owner_id`) | Owner may |
| --- | --- | --- |
| reader_sources | `source_id` → sources (cascade), `created_at`; pk `(owner_id, source_id)` | select, insert, delete |
| reader_item_state | `item_id` → items (cascade), `read_at`; pk `(owner_id, item_id)`; row present = read | select, insert, delete |
| reader_settings | `owner_id` pk, `theme` default `system`, `updated_at` | select, insert, update |
| google_tokens | `owner_id` pk, `vault_secret_id` uuid, `scopes` text[], `created_at`, `updated_at` | select metadata only (no token column) |
| gmail_accounts | `owner_id` pk (one inbox in v0), `email`, `history_id`, `watch_expires_at`, `connected_at`, `last_sync_at` | select |
| newsletter_senders | `id`, `address`, `display_name`, `detected_as` (`substack`, `beehiiv`, `keyword`, `other`), `status`, `first_seen_at`, `decided_at`; unique `(owner_id, address)` | select, update `status` only |
| bluesky_accounts | `owner_id` pk, `handle`, `did`, `last_follow_sync_at` | select, insert, update, delete |
| bluesky_follows | `id`, `did`, `handle`, `display_name`, `avatar_url`, `selected` bool default false, `next_poll_at`, `last_post_at`, `last_polled_at`, `consecutive_failures`; unique `(owner_id, did)` | select, update `selected` only |

Workers (service) write `gmail_accounts`, `newsletter_senders` (new rows as `pending`), `bluesky_follows` (imported) and `google_tokens` (through the function). Readers change decisions, not facts.

## Queues and runs (service only; no policy for `anon` or `authenticated`)

**enrichment_queue**: `id`, `item_id` → items (cascade), `kind` (`open_graph`), `domain`, `status`, `attempts` int, `next_attempt_at`, `last_error`, `created_at`; unique `(item_id, kind)`; index `(domain, next_attempt_at) where status in ('pending','failed')`.

**worker_runs**: `id`, `service`, `instance` text, `started_at`, `finished_at` null, `status`, `items_seen`, `items_written`, `error_summary` null.

**feed_runs**: `id`, `feed_id` → feeds (cascade), `worker_run_id` → worker_runs (set null), `started_at`, `finished_at`, `status`, `http_status` null, `item_count`, `new_item_count`, `latency_ms`, `error_message` null. Index `(feed_id, started_at desc)`.

**pipeline_errors**: `id`, `fingerprint` unique (64 lowercase hex), `service`, `error_type`, `top_frame`, `message` (max 2,000), `traceback` (max 60,000), `occurrences` int ≥ 1, `first_seen_at`, `last_seen_at`, `last_fired_at` null, `triage_status`, `pr_url` null.

**storage_cleanup**: `id`, `bucket`, `path`, `created_at`, `done_at` null. Drained by the Gmail worker.

## Functions (all `security definer` with `search_path = ''` unless noted)

| Function | Who | What |
| --- | --- | --- |
| `claim_due_feeds(batch_size, lease)` | service | Returns due feeds, `for update skip locked`, extends `next_poll_at` by the lease |
| `claim_due_bluesky_follows(batch_size, lease)` | service | Same for selected follows |
| `record_pipeline_error(...)` | service | Upsert by fingerprint; reopen a fixed error |
| `save_google_refresh_token(token)` | authenticated | Stores in Vault for `auth.uid()`, writes `google_tokens` |
| `get_google_refresh_token(owner)` | service | Returns the decrypted token |
| `disconnect_gmail()` | authenticated | Deletes the caller's newsletter data, sender rows, account row and token |

Triggers: `items` feed-time insert and update guard; `newsletter_senders` reject → delete that sender's items; `google_tokens` before delete → remove Vault secret; `newsletter_images` after delete → `storage_cleanup`; `updated_at` maintenance.

## View

**feed_items** (`security_invoker`): columns `id`, `feed_time`, `item` (the whole items row as JSON, the `FeedEntry` schema), `is_read` and `read_at`; callers order by `feed_time desc, id desc` for keyset paging; rows are the caller's followed news sources, own newsletters, and selected Bluesky follows; `order by feed_time desc, id desc`. Revoked from `anon`.

## Relationships

```text
auth.users 1─n reader_sources n─1 sources 1─n feeds 1─n feed_runs
auth.users 1─1 reader_settings, google_tokens, gmail_accounts, bluesky_accounts
auth.users 1─n newsletter_senders 1─n items(newsletter) 1─1 newsletter_bodies, 1─n newsletter_images
auth.users 1─n bluesky_follows ··(did)·· items(bluesky)
sources 1─n items(news);  feeds 1─n items(news);  items 1─n enrichment_queue
auth.users 1─n reader_item_state n─1 items
worker_runs 1─n feed_runs;  pipeline_errors, storage_cleanup stand alone
```

## Validation rules carried by the schemas

URLs are `format: uri` with `http`/`https` only; `external_id`, `title` and `url` non-empty; `feed_time ≤ first_seen_at`; `fingerprint` pattern `^[0-9a-f]{64}$`; DIDs start `did:`; all objects `additionalProperties: false` except `embed.kind`-specific optional fields.
