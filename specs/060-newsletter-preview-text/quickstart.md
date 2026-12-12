# Quickstart: Cleaner newsletter preview text

## Local checks

1. `uv run pytest services/gmail/newsletters -q`: the rules on the anonymized fixtures, build, store requests, backfill and sync.
2. `pnpm gate contracts --check --base origin/main` and `pnpm --filter @news-reader/contracts test`.
3. Database: `supabase start`, `supabase db reset --local`, `supabase test db` (includes `25_newsletter_preview_version.test.sql`).

## On dev after merge (read-only checks; the worker does the writing)

1. The deploy applies the migration. Then wait for 5 worker runs (about 50 minutes).
2. In Supabase SQL (read-only), check how many bodies the backfill has left:
   `select count(*) from newsletter_bodies where preview_version is null;` should reach 0.
3. Check that no preview still has a web address or boilerplate:
   `select count(*) from items where platform='newsletter' and (description ~* 'https?://' or description ilike '%view this post on the web%');` should be 0.
4. Open the feed and scan the newsletter cards: each shows a teaser line, not links.
