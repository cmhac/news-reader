# Quickstart: check spec 044

Prerequisites: `pnpm install`, Docker and the Supabase CLI for the database tests, `PW_CHROMIUM_PATH=/opt/pw-browsers/chromium` for Playwright.

1. Contract: `pnpm gate contracts --check` passes; `packages/contracts/VERSION` is 4.5.0.
2. Database: `supabase start`, then `pnpm gate migration-tests` and the pgTAP suite (`supabase test db`) pass, including `21_newsletter_featured_images.test.sql`.
3. Worker: `uv run pytest services/gmail/newsletters` passes, including the image header reader (PNG, GIF, JPEG with EXIF, WebP variants, junk), the rule (banner, tie of 4 → first 3, dedupe), remote measuring (only always-load senders, no request for others, user agent, no referrer, time limit, 1×1 redirect) and the catch-up (30 days, 20 per reader, marks checked).
4. Client: `pnpm --filter @news-reader/ui test` and `pnpm --filter client test` pass (collage layouts, drop on error or small load, lead vs thumbnail, signed URLs).
5. UI: `pnpm dev:web`, demo data: the first feed item is a newsletter with a lead picture; further down, a pair and a three-picture collage in thumbnails; a read letter's picture is gray. Check light, dark and e-ink; `pnpm gate snug` and the Playwright UI suite pass.
6. On dev after merge (by hand): set a real sender to always load images; within one worker run its letters from the last 30 days show pictures; switch it off and reload the feed: the pictures are gone.
