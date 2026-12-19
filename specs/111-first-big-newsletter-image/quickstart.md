# Quickstart: First big picture as a newsletter's featured picture

## Local checks

1. `uv run pytest services/gmail/newsletters -q`: the two-tier rule, early-stop measuring, store replacement and the shared fixtures.
2. `pnpm --filter @news-reader/client test -- approvalFetch`: the TypeScript copy against the same fixture.
3. Database: `supabase start`, `supabase db reset --local`, `supabase test db` (includes `40_featured_image_recheck.test.sql`).

## On dev after merge (read-only checks; the worker does the writing)

1. The deploy applies the migration; wait a few worker runs (20 letters per reader per run).
2. `select count(*) from newsletter_bodies where featured_checked_at is null;` should fall to 0 for approved senders' recent letters.
3. Open the feed: the Buffett magazine letter card shows its first picture of at least 800 × 400, not a later larger one.
4. `select count(distinct item_id) from newsletter_featured_images;` should stay near 202 (letters with no big picture keep their fallback picture).
