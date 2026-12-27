# Quickstart

## Local checks

```bash
uv run --directory services/news/bluesky pytest
supabase db reset --local && supabase test db
pnpm --filter @news-reader/contracts test:db
pnpm --filter @news-reader/client test
```

Sample Admin: `pnpm dev:web`, then `/admin/outlets?demo=admin`. Grist shows Check again, Longreads shows links to other sites. In Add outlet, look up `grist.org` and `longreads.com`.

## After merge, on dev

The deploy applies the migration, and the news job runs every 10 minutes.

1. Within 30 minutes, Admin › Outlets › Grist lists `dlvr.it` under Short links, and its stories from the past week are in the feed at their original times (SC-001).
2. Longreads is under Needs attention. Grist is not.
3. In the job's log on Render, the first pass has a `short-link services learned` line, and later passes finish in under 2 minutes (SC-007).
4. After a week, no row in `outlet_short_links` that isn't confirmed has more than three links (SC-006).

Nothing needs to be set by hand.
