# Quickstart: Day labels on older feed timestamps

1. `pnpm --filter @news-reader/client test -- model` : unit tests for every bucket.
2. `pnpm dev:web`, open the feed with demo data: today's cards show a clock time; older cards show "Yesterday", "3 days ago" or "Dec 4"; pinned unread newsletters from earlier days carry labels too.
3. `pnpm exec playwright test feed-day-labels` (apps/client) for the UI check.
