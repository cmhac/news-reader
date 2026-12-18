# Quickstart: check the counts

1. Database: `pnpm gate migration-tests` (needs Docker and the Supabase CLI) runs `36_pinned_unread_counts.test.sql`.
2. Client unit tests: `pnpm --filter @news-reader/client test -- useFeed`.
3. UI: `PW_CHROMIUM_PATH=/opt/pw-browsers/chromium pnpm --filter @news-reader/client exec playwright test tests/ui/feed-counts-match.spec.ts --workers=1`.
4. By hand (sample app): open the feed with a newsletter that has 4 unread letters and one with 1. The header says "3 unread newsletters", the group lists 3, the Sources filter shows 2 and 1 and All sources 3. Open a pinned letter: every number drops by 1. Open an older unread letter below the group: no number changes.
