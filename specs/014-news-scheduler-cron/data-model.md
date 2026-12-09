# Data model: News scheduler cron jobs

No tables, columns or functions are added. The feature reads and writes existing tables.

| Table | Read | Written |
| --- | --- | --- |
| `sources` | slug, id, active for `--sources` | never |
| `feeds` | rows of chosen sources | `next_poll_at` (lease, then backoff), validators, success and item times, `consecutive_failures` (through worker-core) |
| `items` | ids by `(source_id, external_id)`; repair sweep | inserted by worker-core |
| `enrichment_queue` | existence through embedded select | inserted: `item_id`, `kind = open_graph`, `domain`; `status`, `attempts`, `next_attempt_at` keep their defaults |
| `worker_runs`, `feed_runs`, `pipeline_errors` | | by worker-core |

In-process types (not persisted):

- `Selection`: `slugs_or_ids: list[str]`, `force: bool`, `dry_run: bool`. Invariants: `force` requires a non-empty selection.
- `IngestReport`: `feeds_claimed`, `feeds_ok`, `feeds_not_modified`, `feeds_failed`, `items_seen`, `items_new`, `queued_by_hook`, `queued_by_repair`, `skipped_items`, `failures: list[FeedFailure]`, `stopped_by_budget: bool`.
- `FeedFailure`: `feed_id`, `host`, `status`, `message`.

State: a feed is due when `next_poll_at` is null or past; a claim leases it for 300 s; the pass sets the next poll from the feed's interval and its failure count (worker-core backoff).
