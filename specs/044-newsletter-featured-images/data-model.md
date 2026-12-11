# Data model: Newsletter featured images (spec 044)

Contract version 4.5.0 (after spec 043's 4.4.0). One migration, `supabase/migrations/20261211230000_newsletter_featured_images.sql` (timestamp re-checked against 043's when either merges).

## newsletter_images (existing, changed)

| Field | Type | Rule |
| --- | --- | --- |
| width | integer, null | > 0; real pixel width, set by the worker when it can read the header |
| height | integer, null | > 0; real pixel height |

Rows stored before this feature keep null sizes and are never candidates.

## newsletter_bodies (existing, changed)

| Field | Type | Rule |
| --- | --- | --- |
| featured_checked_at | timestamptz, null | Set when the worker has chosen (or found no) featured picture for this letter. Null = never checked. Readable by its reader like the rest of the row (harmless). |

Partial index on `(owner_id)` where `featured_checked_at is null` for the catch-up query.

## newsletter_featured_images (new)

One row per chosen picture of one letter, 1 to 3 rows per letter.

| Field | Type | Rule |
| --- | --- | --- |
| id | uuid | primary key |
| item_id | uuid | FK items(id) on delete cascade |
| owner_id | uuid | FK auth.users on delete cascade; equals the item's owner |
| position | smallint | 1–3; unique with item_id; reading order |
| url | text, null | remote `https?://` address, ≤ 2000 chars |
| image_id | uuid, null | FK newsletter_images(id) on delete cascade |
| width | integer | ≥ 300 |
| height | integer | ≥ 150 |
| created_at | timestamptz | default now() |

Check: exactly one of `url` and `image_id` is set; width/height ≤ 3 and ≥ 0.5. RLS: readers select rows where `owner_id = auth.uid()`; no reader writes; service role writes. Schema `newsletter-featured-image.schema.json`.

## feed_items view (existing, changed)

Gains one column, appended last: `featured_images jsonb`, null unless the item is a newsletter whose sender has `always_load_remote_images = true` and has at least one row. Value: array ordered by position of `{ "url": string|null, "storage_path": string|null, "width": int, "height": int }` (`storage_path` from the joined `newsletter_images` row). `feed-entry.schema.json` gains `featured_images` (nullable array, 1–3 items).

## Lifecycle

1. Letter stored from an always-load sender → worker measures, writes 0–3 rows, sets `featured_checked_at`.
2. Letter stored from another sender → nothing (`featured_checked_at` stays null).
3. Each run, catch-up: newest-first letters with null `featured_checked_at`, sender always-load, `feed_time` within 30 days, ≤ 20 per reader → same as 1.
4. Sender switched off → view returns null; rows stay. Switched on again → view returns them again.
5. Letter, sender (rejection) or reader deleted, or Gmail disconnected → items deleted → rows cascade.

## Service-role function

`featured_image_backlog(p_owner uuid, p_since timestamptz, p_limit int)` returns `(item_id, html)` for step 3; `security definer`, `search_path = ''`, execute granted to `service_role` only.
