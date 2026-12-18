# Data model: Unread counts match the pinned newsletters

No table, column or schema change. One database function changes meaning:

- **`feed_unread_counts()`** (same columns and types): `unread` for a newsletter sender row = unread, not hidden newsletters that are among that sender's 2 newest not-hidden newsletters (ordered by `feed_time` descending, then `id` descending). Outlet rows and `total` are unchanged.
