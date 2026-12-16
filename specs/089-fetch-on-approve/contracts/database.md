# Database contract: fetch on approve

All functions are `security definer`, `set search_path = ''`, executable by `authenticated` only, and act for `auth.uid()`. Each raises a plain error (no mail content in it) when a check fails.

## `start_approval_fetch(p_sender uuid) returns uuid`

Checks: the sender belongs to the caller and is `approved`; the caller has a `gmail_accounts` row with no `needs_reconnect_since`. Marks any earlier `running` fetch of the same sender `stopped` (`replaced`). Inserts a `running` row and returns its id.

## `store_approval_letter(p_fetch uuid, p_external_id text, p_title text, p_description text, p_published_at timestamptz, p_sender_address text, p_html text, p_preview_version integer) returns uuid`

Checks: the fetch is the caller's and `running`; its sender is still `approved`; `p_external_id` is 1 to 200 characters; `p_html` at most the worker's `max_html_bytes`. Inserts the newsletter item (Gmail link from the id, `first_seen_at`/`feed_time` now and the received time as the worker does) unless the caller already has an item with that Gmail id, then its body. Returns the new item id, or null when it already existed. Adds one to the fetch's `stored` count when it stores.

## `note_approval_image(p_fetch uuid, p_item uuid, p_number integer, p_content_type text, p_content_id text, p_size_bytes integer, p_width integer, p_height integer) returns uuid`

Checks: running fetch of the caller; the item is the caller's and belongs to the fetch's sender; the storage object `<uid>/<item>/<number>` exists. Inserts the `newsletter_images` row, returns its id.

## `save_approval_featured(p_fetch uuid, p_item uuid, p_pictures jsonb) returns void`

`p_pictures`: up to 3 objects `{url?, image_id?, width, height}` (exactly one of url and image_id; image_id must be one of the item's images). Writes `newsletter_featured_images` (positions 1..n, duplicates ignored) and sets the body's `featured_checked_at`.

## `finish_approval_fetch(p_fetch uuid, p_state text, p_checked integer, p_reason text) returns void`

Checks: the caller's fetch, still `running`; state in `done`, `stopped`, `failed`. Sets `finished_at`, `state`, `checked`, `stop_reason`.

## Changed trigger `newsletter_senders_after_update`

Deletes the sender's items when `old.status = 'approved'` and `new.status <> 'approved'`, and keeps deleting them when the status becomes `rejected` from any status.

## Storage policy `newsletter_images_insert_own`

`insert` on `storage.objects` for `authenticated` when `bucket_id = 'newsletter-images'`, the first folder is `auth.uid()`, and the second folder is the id of an item owned by the caller whose sender is approved.
