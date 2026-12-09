# Data model: Gmail newsletter ingest

No tables, columns or contract shapes are added by this feature. It reads and writes existing contract tables with the service role; `gmail_accounts.needs_reconnect_since` comes from spec 013.

## In-memory types (package-private)
- **ParsedMessage**: `gmail_id`, `thread_id`, `received_at` (from `internalDate`), `from_address`, `from_name`, `subject`, `headers` (names and values, in memory only), `text`, `html`, `attachments` (id, content type, size, content id).
- **Detection**: `is_candidate: bool`, `detected_as: sender_detected_as` (`substack`, `beehiiv`, `keyword`, `other`), `reason` (rule number, never content).
- **BuiltItem**: `RawItemNewsletter` fields plus `images` (bytes, content type, content id).
- **ReaderOutcome**: `reader_short_id`, `status` (`ok`, `revoked`, `skipped_marked`, `google_unavailable`, `error`), `seen`, `stored`, `pending_senders`, `skipped_messages`.

## Tables touched
| Table | Read | Written |
| --- | --- | --- |
| `gmail_accounts` | all connected accounts | `history_id`, `last_sync_at`, `needs_reconnect_since` |
| `newsletter_senders` | per reader | insert pending sender (`on conflict do nothing`); `status`/`decided_at` by the sender commands only |
| `items` | none | insert newsletter items through `insert_items_ignore` (an empty result = already stored) |
| `newsletter_bodies` | none | one row per new item |
| `newsletter_images` and bucket `newsletter-images` | none | one row and one object per stored image |
| `worker_runs`, `pipeline_errors` | via worker-core | via worker-core |

## Rules
- A sender's `status` is never changed by the worker.
- An item is inserted only for a sender with `status = approved` (the database also enforces it).
- Messages that are not candidates, or are candidates from pending or rejected senders, write nothing except the first-seen pending sender record.
