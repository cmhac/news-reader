# Data model: Fetch on approve

## New table `approval_fetches` (contract schema `approval-fetch.schema.json`)

One quick fetch for one reader and one approved sender. No email content.

| Column | Type | Rules |
| --- | --- | --- |
| `id` | uuid | primary key |
| `owner_id` | uuid | the reader; cascade on user delete |
| `sender_id` | uuid | the approved sender; cascade on sender delete |
| `started_at` | timestamptz | set by `start_approval_fetch` |
| `finished_at` | timestamptz null | set by `finish_approval_fetch` |
| `state` | text | `running`, `done`, `stopped`, `failed` |
| `checked` | integer ≥ 0 | emails read from Gmail |
| `stored` | integer ≥ 0 | newsletters stored |
| `stop_reason` | text null, ≤ 200 | why it stopped or failed (`undone`, `rejected`, `signed-out`, `replaced`, `time`, `gmail-refused`, `token-refused`, `error`) |

State transitions: `running` → `done` | `stopped` | `failed`, once. A fetch still `running` 10 minutes after it started counts as abandoned (app closed); the background backfill covers it.

RLS: the reader can select their own rows; no direct insert/update/delete (only the functions below). The operator reads all rows through the admin section's service access (no change there in this feature).

## Changed behaviour of existing tables

- `newsletter_senders`: the after-update trigger deletes the sender's items when the status changes from `approved` to anything else (was: only to `rejected`). Bodies, images (with storage cleanup) and featured rows cascade.
- `items`: new newsletter rows come through `store_approval_letter`, with the same fields the worker writes (`platform` newsletter, `external_id` = Gmail id, `url` = Gmail link, `title`, `description` = preview, `published_at`, `first_seen_at`, `feed_time`, `owner_id`, `sender_id`, `sender_address`). Duplicates (same reader and Gmail id) are skipped, as `insert_items_ignore` does.
- `newsletter_bodies`: `html`, `size_bytes`, `preview_version` = current rules version, `featured_checked_at` set when the featured step ran.
- `newsletter_images`: one row per stored attached picture, path `<owner>/<item>/<n>`, with width and height.
- `storage.objects` (`newsletter-images`): new insert policy: the signed-in reader may upload only under their own id and only for an item of theirs whose sender is approved.

No read-state rows are written (spec 086): new items are unread.
