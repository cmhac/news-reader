# Bluesky news ingest: news from outlets' official Bluesky accounts

## In short

The way news gets into the app today. A job every 10 minutes reads the recent posts of each outlet's official Bluesky account and turns each linked story into a news item, with its headline, summary, image and like and repost counts.

## What problem this solves

Reading publishers' own feeds (010) needed many fragile pieces and a second job to fill in missing details (012). A test on Dec 9 showed that outlets' Bluesky posts already carry clean link previews and engagement numbers, are free to read, and cover most of the outlets.

## What changes

Adds a Bluesky reader job and a database table of outlet accounts that Chris can edit by adding or removing rows. Each story becomes one item, and each post about it is recorded with its counts, which are refreshed for recent posts. Short links are expanded by asking only the link shortener. The old feed fetchers, enrichment job and scheduler were deleted, along with the old data, and the outlet tool switched to managing accounts.

## Where it fits

Replaces 010, 012 and 014. Built on the worker library (009) and the outlet tool (011). The feed screen (023) shows its items, and the Sources screen (024) manages its accounts.

## Status

Shipped Dec 9, 2026. Changed by 123: the list of short-link services now grows from outlets' own posts. That replaces three rules here (FR-011, FR-013 and FR-047): the listed services are only a starting set, the job may ask an unknown short-looking address once where it leads, and the test that guards which sites it contacts allows that one request. Two more are narrowed (FR-009 and FR-012): skipped links are noted for 7 days, and that one request may reach a publisher's page, which is never read. Changed by 124: each outlet can have several domains instead of one, and stories that enough people share on Bluesky can be added too.

## Links

- [Full specification](spec.md)
- [Plan](plan.md)
- [Tasks](tasks.md)
- [Research notes](research.md)
- [How to check it works](quickstart.md)
- Related: [010-news-fetchers](../010-news-fetchers/)
- Related: [012-enrichment](../012-enrichment/)
- Related: [014-news-scheduler-cron](../014-news-scheduler-cron/)
- Related: [023-client-feed](../023-client-feed/)
- Related: [024-sources-settings](../024-sources-settings/)
- Changed by: [123-learn-short-links](../123-learn-short-links/)
- Changed by: [124-publication-registry](../124-publication-registry/)
