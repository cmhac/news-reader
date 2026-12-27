# Database interface

- `public.pinned_newsletter_ids() returns setof uuid`: signed-in readers only, their own letters by the pinned rule, newest first, at most 200.
- `public.feed_unread_counts()`: same shape as before; a newsletter counts by the pinned rule.
- `public.alert_unread_count(p_owner uuid)`: same shape, service role only; same rule.
- `public.reader_started_items`: insert with "ignore duplicates" to mark a letter started.
