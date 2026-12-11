# Data contract: one definition of every piece of data

## In short

Defines, in one place, the shape of everything the app stores and passes around (news items, newsletters, readers, sources), and builds the database tables from those definitions.

## What problem this solves

The app has parts written in two languages, TypeScript for the app and Python for the background workers, plus a database. If each kept its own idea of what a news item looks like, they would drift apart and break each other. The project wanted a single source of truth, set up before the platform-specific work began.

## What changes

Adds JSON Schema files (a standard way to describe data shapes) from which code for both languages is generated automatically, never hand-written. Adds every database table for news, newsletters and Bluesky, rules so each reader can only see their own data, a per-reader feed, and checks that fail if the generated code, the test samples or the database drift from the definitions. Also starts the shared worker library as empty interfaces.

## Where it fits

Everything that stores or reads data builds on this, starting with the worker library (009). A guard that only a dedicated feature could change these definitions was later replaced in 021.

## Status

Shipped Dec 8, 2026; its change-only-in-own-feature rule was replaced by 021.

## Links

- [Full specification](spec.md)
- [Plan](plan.md)
- [Tasks](tasks.md)
- [Research notes](research.md)
- [How to check it works](quickstart.md)
- Related: [009-worker-core](../009-worker-core/)
- Related: [013-ingest-contract-update](../013-ingest-contract-update/)
- Related: [021-contract-changes-in-any-pr](../021-contract-changes-in-any-pr/)
