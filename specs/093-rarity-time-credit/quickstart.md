# Quickstart: Favor less frequent sources in the feed

## Local database

1. `supabase start` (Docker), then `supabase db reset --local && supabase test db`: `33_rarity_time_credit.test.sql` checks the rule cases in [contracts/ranking.md](contracts/ranking.md), the backfill, the update trigger and RLS.

## Client

1. `pnpm --filter @news-reader/client test` (rarity, order, feedApi, demoApi, useFeed, model).
2. `pnpm dev:web`, open `http://localhost:5173/feed?demo=1`: a rare sender's or outlet's item sits above newer items from busy sources; every time label is real; day headings never repeat.
3. `apps/client/tests/ui/feed-rarity.spec.ts` checks the same in Playwright.

## Dev check after merge (Chris)

Deploy dev applies the migration and backfills. In the app on dev, the top 20 at a busy evening hour should show more sources than before (Dec 15, 9 PM ET: 4 sources, 12 Post items). Read-only check:

```sql
select s.name, round(r.rate::numeric,2) rate, round(r.credit_hours::numeric,1) credit
from item_ranks r join items i on i.id = r.item_id left join sources s on s.id = i.source_id
order by r.rank_time desc limit 20;
```
