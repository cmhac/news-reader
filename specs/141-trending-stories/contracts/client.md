# Client

- `FeedApi.trends(): Promise<Trend[]>` and `FeedApi.trend(id): Promise<TrendPage | null>`.
- Placement (`placeTrends`): Latest gets the newest trend with 5 or more outlets. Each topic section gets the newest remaining trend filed there. An article is on one card only: a later card drops articles an earlier one has, and needs 2 left.
- Block key `trend:<id>`, never split across e-reader pages when it fits.
- Address: `/feed/trend/<id>`. Phone: over the feed with a back button. Computer: beside the feed.
- Alert `trends_failing` opens `/admin/outlets`.
