# Data model: Newsletter screens

No new tables, columns or migrations. The feature reads and writes these existing contract shapes (generated types in `@news-reader/contracts`).

## NewsletterSender (`newsletter_senders`, schema `newsletter-sender.schema.json` 1.1.0)

| Field | Used for | Reader may change |
| ----- | -------- | ----------------- |
| `id` | row key, filter key | no |
| `owner_id` | RLS (own rows only) | no |
| `address` | shown beside the name; name fallback | no |
| `display_name` | row title (address when null) | no |
| `detected_as` | reason chip: substack → "Substack", beehiiv → "beehiiv", address → "Newsletter address", keyword → "Says newsletter", other → "Mailing list" | no |
| `status` | group: pending → Waiting, approved → Approved, rejected → Rejected | yes (`update (status)` grant) |
| `first_seen_at` | relative time on Waiting rows, newest first | no |
| `decided_at` | stamped by trigger; orders Approved and Rejected (newest decision first) | no (trigger) |
| `always_load_remote_images` | Always load images switch and the newsletter prompt | yes (`update (always_load_remote_images)` grant) |

### State transitions (reader actions)

```text
pending  --Approve-->  approved   (worker fetches last 30 days on its next run)
pending  --Reject--->  rejected   (nothing stored, nothing deleted; Undo -> pending)
approved --Reject--->  rejected   (trigger deletes the sender's items, bodies and images; confirm, no Undo)
rejected --Approve-->  approved   (worker fetches last 30 days)
approved --Undo----->  pending    (only straight after a first approval)
```

## Item (`items`, newsletter rows)

Read only: `sender_id` to count stored newsletters per approved sender and for the reject confirmation.

## FeedEntry (`feed_items` view)

Read only: `sender_id` and `source_name` of an open newsletter, to find its sender.

## Client-side view models (not stored)

- **SenderRow**: `{ id, name, address, reason, firstSeen, status, alwaysLoad, stored? }`.
- **SenderGroups**: `{ waiting: SenderRow[], approved: SenderRow[], rejected: SenderRow[] }`.
- **ImageState**: `'none' | 'prompting' | 'loaded' | 'always'` for the open newsletter (`none` when it has no remote images).
