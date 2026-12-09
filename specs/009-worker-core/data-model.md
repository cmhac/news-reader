# Data model: Worker core

No tables, columns or contract shapes are added. Everything stored uses the tables from spec 007 (`feeds`, `bluesky_follows`, `items`, `worker_runs`, `feed_runs`, `pipeline_errors`). The types below exist only in code, inside `packages/worker-core`, and none duplicates a contract type.

## WorkerSettings (from the environment)

| Field | Variable | Default | Notes |
| --- | --- | --- | --- |
| `supabase_url` | `SUPABASE_URL` | required | |
| `service_key` | `SUPABASE_SECRET_KEY` | required | redacted everywhere |
| `instance` | `WORKER_INSTANCE` | host name | stored in `worker_runs.instance` |
| `batch_size` | `WORKER_BATCH_SIZE` | 50 | claim size, 1-500 |
| `concurrency` | `WORKER_CONCURRENCY` | 8 | simultaneous fetches, 1-64 |
| `lease_seconds` | `WORKER_LEASE_SECONDS` | 300 | must outlast one fetch; 30-3600 |
| `loop_interval_seconds` | `WORKER_LOOP_INTERVAL_SECONDS` | 60 | loop mode only |
| `fetch_timeout_seconds` | `WORKER_FETCH_TIMEOUT_SECONDS` | 20 | per request |
| `min_host_interval_seconds` | `WORKER_MIN_HOST_INTERVAL_SECONDS` | 1.0 | |
| `user_agent_name` | `POLLER_USER_AGENT` | `NewsReaderBot/1.0` | product token; the user agent is `<name> (+<contact>)` |
| `user_agent_contact` | `POLLER_CONTACT` | required | e.g. a URL or address, put in the user agent |
| `routine_enabled` | `CLAUDE_ROUTINE_ENABLED` | false | only `true` enables firing |
| `routine_url` | `CLAUDE_ROUTINE_URL` | none | redacted |
| `routine_token` | `CLAUDE_ROUTINE_TOKEN` | none | redacted |

Validation errors name the variable, never the value.

## ClaimedTarget

What the claim returns for one unit of work.

- `target: FetchTarget` (from `interfaces.py`: id, url, kind, etag, last_modified)
- `table`: `feeds` or `bluesky_follows` (where to write results)
- `source_id`, `feed_id`: set for news feeds (feed id equals target id); used to build `ItemContext`
- `interval_seconds`: the feed's `poll_interval_seconds` (default 300 for follows: 600)
- `consecutive_failures`: current count

For a Bluesky follow the target `url` is the follow's DID and `kind` is `bluesky`; the Bluesky fetcher turns it into a request.

## PassResult

- `status`: `RunStatus`
- `summary`: `RunSummary` (items_seen, items_written, error_summary)
- `feeds_ok`, `feeds_not_modified`, `feeds_failed`, `items_skipped`
- `exit_code`: 0 when the pass completed, 1 when it aborted

## Target outcome and state changes

| Outcome | Feed run status | Target update |
| --- | --- | --- |
| items returned | `success` | etag, last_modified, `last_success_at`, `last_item_at` if new items, failures 0, next poll = now + interval |
| not modified | `not_modified` | `last_success_at`, failures 0, next poll = now + interval |
| fetcher raised / HTTP error | `error` | failures + 1, next poll by backoff (honouring retry-after) |
| timeout | `timeout` | same as error |

## Fingerprint

`sha256("{service}|{error_type}|{top_frame}")` as 64 lowercase hex, matching `pipeline_errors.fingerprint`.

## State transitions

- `worker_runs.status`: `running` at start, then `success` or `error`; a crash leaves `running` (visible, unfinished).
- `pipeline_errors.triage_status` is handled by the existing `record_pipeline_error` function (`fixed` becomes `reopened`); this library only sets `last_fired_at`.

Bluesky follows have no feed-run rows (`feed_runs.feed_id` references `feeds`); their attempts count in the run's totals and update the follow row only.
