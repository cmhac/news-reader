# Research: spec 061

## Where to apply the rule
- Decision: in `pinned()` of both feed APIs, via one pure function.
- Rationale: `useFeed` already drops pinned ids from the dated list, so no hook change; counts come from a separate call and stay untouched.
- Alternatives: a database view with a window function (needs a migration and a contract bump for a small client rule, rejected); changing `useFeed` (touches the load, regroup and undo paths, rejected).

## How to find a sender's 2 newest
- Decision: second light query (`id, sender_id, feed_time`) for non-hidden newsletters, newest first, capped at 5,000; keep unread rows whose id is in each sender's top 2.
- Rationale: counts read letters too (Q1 = A), so the unread query alone cannot rank. Newsletters always have a sender id.
- Alternatives: per-sender queries (N round trips, rejected).
