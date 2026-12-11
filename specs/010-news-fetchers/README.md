# News fetchers: reading publishers' news feeds

## In short

The first way news got into the app: code that read publishers' RSS, Atom and Google News sitemap feeds (machine-readable lists of their latest stories) and turned each entry into a news item with a headline, summary, link and time.

## What problem this solves

A news reader needs a steady supply of headlines from many outlets, about 150 feeds in the plan, fetched politely and without ever copying article text or getting around paywalls.

## What changes

Added a Python package that fetched each active feed once per run, understood all three feed formats, cleaned up links and dates, and reported results per feed. It never touched the database itself and was tested only against saved copies of real feeds, never live websites.

## Where it fits

Built on the worker library (009) and fed the scheduler (014) and enrichment (012). It was removed in 018, when the project switched to reading outlets' official Bluesky accounts instead.

## Status

Shipped Dec 9, 2026; removed by 018 the same day.

## Links

- [Full specification](spec.md)
- [Plan](plan.md)
- [Tasks](tasks.md)
- [Research notes](research.md)
- [How to check it works](quickstart.md)
- Related: [009-worker-core](../009-worker-core/)
- Related: [014-news-scheduler-cron](../014-news-scheduler-cron/)
- Related: [018-bluesky-news-ingest](../018-bluesky-news-ingest/)
