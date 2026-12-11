# Enrichment: filling in missing summaries and images

## In short

A background job that, for news items arriving without a summary or picture, visited the article's page once and copied only the short description and image link that publishers provide for link previews.

## What problem this solves

Many feeds list headlines with no summary or image, which makes a feed hard to scan. Publishers put a short description and preview image in their pages' metadata for exactly this purpose.

## What changes

Added a scheduled Python job that worked through a queue of items needing details, fetched each page politely (respecting each site's crawling rules, spacing out requests, identifying itself), and stored only the description and image link, never article text. Failures waited longer before each retry.

## Where it fits

Built on the worker library (009) and fed by the news fetchers (010) through the scheduler (014). It was removed in 018: outlets' Bluesky posts already carry a headline, summary and image.

## Status

Shipped Dec 9, 2026; removed by 018 the same day.

## Links

- [Full specification](spec.md)
- [Plan](plan.md)
- [Tasks](tasks.md)
- [Research notes](research.md)
- [How to check it works](quickstart.md)
- Related: [010-news-fetchers](../010-news-fetchers/)
- Related: [014-news-scheduler-cron](../014-news-scheduler-cron/)
- Related: [018-bluesky-news-ingest](../018-bluesky-news-ingest/)
