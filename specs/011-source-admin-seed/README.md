# Source admin tool and starting list of outlets

## In short

A command-line tool Chris runs on his own computer to manage the list of news outlets the app reads, plus a reviewed starting list of about 25 paywalled US outlets.

## What problem this solves

The app needs a catalogue of outlets and where to read them from. Chris wanted to manage it himself without a hosted admin website, and to have a vetted list to start from.

## What changes

Added `source-admin`, which can check a candidate source, then add, list, edit, pause and remove outlets, and import or export a version-controlled starting list (`services/source-admin/seed/sources.yaml`). It talks to the database with Chris's own key from his environment, never from the repository. Removing an outlet asks for confirmation first, because its stored items go with it.

## Where it fits

Uses the data definitions from 007. When news moved to Bluesky in 018, the tool's feed commands were replaced by commands for outlets' Bluesky accounts. The starting list is applied to the development database automatically by 017. The Sources screen in 024 covers some of the same ground in the app.

## Status

Shipped Dec 9, 2026; changed by 018 (Bluesky accounts instead of feeds).

## Links

- [Full specification](spec.md)
- [Plan](plan.md)
- [Tasks](tasks.md)
- [Research notes](research.md)
- [How to check it works](quickstart.md)
- Related: [007-data-contract](../007-data-contract/)
- Related: [017-auto-migrate-dev](../017-auto-migrate-dev/)
- Related: [018-bluesky-news-ingest](../018-bluesky-news-ingest/)
- Related: [024-sources-settings](../024-sources-settings/)
