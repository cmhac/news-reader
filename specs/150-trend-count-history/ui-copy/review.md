# Changed interface text

Written by `pnpm gate ui-copy --write` from `review.json`. Do not edit by hand.

1 lines, 0 words before and 51 after. `[…]` is a value filled in by the app.

## What was checked

- Checked each number against record_trend_snapshots and totals(): post_count from Bluesky, posts read, posts from the last 15, 30 and 60 minutes, likes, reposts, replies and quotes added up, and outlets saying breaking. No post, text, handle or account ID is saved. Chris approved adding it and asked to keep it narrow.

## apps/client/src/pages/Privacy.tsx

| Before | After | Decision |
| --- | --- | --- |
|  | For each trend it also keeps these numbers: how many posts Bluesky says it has; how many posts News reader read, and how many of those are from the last 15, 30 and 60 minutes; their total likes, reposts, replies and quotes; and how many news outlets in it say “breaking”. | new |
