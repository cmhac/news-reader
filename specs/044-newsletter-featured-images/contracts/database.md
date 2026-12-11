# Contract: database (spec 044)

- `newsletter_images.width`, `.height`: nullable positive integers (schema `newsletter-image` 1.1.0).
- `newsletter_bodies.featured_checked_at`: nullable timestamptz (schema `newsletter-body`, minor bump); not granted to `authenticated`.
- New table `public.newsletter_featured_images` (schema `newsletter-featured-image` 1.0.0, `x-db.table`), RLS on, `select` for `authenticated` where `owner_id = auth.uid()`, all writes service role.
- View `public.feed_items` gains `featured_images` last (schema `feed-entry` minor bump); null unless the newsletter's sender always loads images.
- Function `public.featured_image_backlog(uuid, timestamptz, int)`, service role only.
- Database test `supabase/tests/database/21_newsletter_featured_images.test.sql`: columns and checks, RLS (own rows only, no writes), cascade from items and newsletter_images, view hides pictures when the sender setting is off, function grants.
- `packages/contracts/VERSION` 4.5.0; generated TS and Python types regenerated with `pnpm gate contracts --write`; fixtures for the new schema and fields.
