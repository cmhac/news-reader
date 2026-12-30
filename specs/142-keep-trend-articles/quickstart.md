# Checks

## Before the merge

`supabase db reset --local && supabase test db`

## On dev, after the deploy (read-only)

1. Note the rows of `trend_items` for live trends, and compare after an hour: none is gone unless its article was deleted (SC-001).
2. `select key, count(*) from trends where ended_at is null group by key having count(*) > 1` finds nothing.
3. `select key, count(*) from trends group by key having count(*) > 1` finds renamed trends, each with its own articles (SC-003).
4. Every card from `feed_trends()` has 3 or more outlets with an article from the last 24 hours (SC-002).
5. `explain analyze` of `feed_trends()` for an administrator, against 34 ms on Dec 29 (SC-004).
