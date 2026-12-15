# Contract: database

Migration `20261215120000_images_by_default.sql`:

1. `create or replace view public.feed_items` (same columns and order as spec 062) with `featured_images` filled for `platform = 'newsletter'` items with no sender-flag condition.
2. `create or replace function public.featured_image_backlog(...)` without the flag condition.
3. `alter table public.newsletter_senders drop column always_load_remote_images;` (its column grant goes with it).

Database tests: sender row has no such column; a letter of an approved sender never switched on carries its featured pictures in `feed_items`; the backlog returns unchecked letters of every approved sender within the window, not waiting or rejected ones; tests 11 and 21 drop the removed-setting checks.
