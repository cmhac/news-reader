# Worker core: the shared toolkit for background jobs

## In short

A shared Python library that every background job builds on, whether it fetches news, reads newsletters from Gmail, or reads Bluesky.

## What problem this solves

The app gets its content from jobs that run on a schedule without anyone watching. Each job needs the same basics: talk to the database, pick up work without two copies clashing, wait and retry politely after failures, record each run, report errors, and identify itself honestly to the websites it visits. Writing that once avoids each job doing it differently.

## What changes

Fills in `packages/worker-core`: settings read from the environment, database access with a fake version for tests, retry timing, run logging, an error handler that groups repeated errors (and can, when switched on, ask an AI agent to look at a new one), a polite web client, and a runner that does one pass or loops. Nothing visible in the app.

## Where it fits

Built on the interfaces from 007. The news fetchers (010) and enrichment (012) used it first; the Gmail worker (016) and the Bluesky news ingest (018) use it today.

## Status

Shipped Dec 9, 2026.

## Links

- [Full specification](spec.md)
- [Plan](plan.md)
- [Tasks](tasks.md)
- [Research notes](research.md)
- [How to check it works](quickstart.md)
- Related: [007-data-contract](../007-data-contract/)
- Related: [016-gmail-newsletter-ingest](../016-gmail-newsletter-ingest/)
- Related: [018-bluesky-news-ingest](../018-bluesky-news-ingest/)
