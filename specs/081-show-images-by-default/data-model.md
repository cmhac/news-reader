# Data model: Show images by default

## newsletter_senders (contract `newsletter-sender`, 5.0.0 → 6.0.0)

- Removed: `always_load_remote_images` (boolean, was default false, reader-updatable).
- Unchanged: id, address, display_name, detected_as, status, first_seen_at, decided_at, latest_message_id, latest_message_at, name_key.

Breaking change for readers of the field (client, worker, fixtures): major bump.

## Feed view and functions

- `feed_items.featured_images` is filled for every `newsletter` item (no sender flag). Everything else is unchanged.
- `featured_image_backlog(owner, since, limit)`: unchecked letters of approved senders within the window, newest first.

## State

No new state. The images choice in the letter view (`hide`, `once`, `always`) is deleted; letters always prepare with images on.
