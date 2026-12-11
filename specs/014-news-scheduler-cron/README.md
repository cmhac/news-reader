# News scheduler: running the news jobs every 10 minutes

## In short

Scheduled jobs that ran every 10 minutes to fetch every news feed that was due and fill in missing details, plus a way for Chris to run one pass by hand against a few chosen outlets.

## What problem this solves

The news fetchers (010) and enrichment (012) were pieces of code with nothing to run them. Chris wanted one real end-to-end run on the development database before any screens existed.

## What changes

Added a small Python service with three commands: fetch due feeds and store new items, work through the enrichment queue, or both once. Two scheduled jobs per environment on Render (the hosting service for background jobs) ran them every 10 minutes. By-hand runs could name specific outlets and had a safe trial mode that changed nothing.

## Where it fits

Tied together 010 and 012 on top of 009. It was removed in 018, which replaced the whole feed-reading pipeline with a single Bluesky job.

## Status

Shipped Dec 9, 2026; removed by 018 the same day.

## Links

- [Full specification](spec.md)
- [Plan](plan.md)
- [Tasks](tasks.md)
- [Research notes](research.md)
- [How to check it works](quickstart.md)
- Related: [010-news-fetchers](../010-news-fetchers/)
- Related: [012-enrichment](../012-enrichment/)
- Related: [018-bluesky-news-ingest](../018-bluesky-news-ingest/)
