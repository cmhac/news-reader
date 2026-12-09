# News scheduler

The commands the Render cron jobs run every 10 minutes, and the way to run one real ingest by hand.

```text
uv run python -m news_reader_scheduler ingest [--sources a,b] [--sources-file F] [--force] [--dry-run] [--budget 420]
uv run python -m news_reader_scheduler enrich
uv run python -m news_reader_scheduler once   [same options as ingest]
```

- `ingest` claims the due news feeds, runs the news fetchers on worker-core, stores new items and queues one `enrichment_queue` row for each stored item that lacks a description or an image. It stops claiming new feeds after 7 minutes (`--budget`), then queues rows for any older incomplete item that missed one (the repair sweep), and prints a summary.
- `enrich` is the enrichment worker's own one-shot run (`services/enrichment`).
- `once` is `ingest` then `enrich`.
- `--sources` takes source slugs or ids; with it, only those sources' feeds are fetched. `--force` fetches them even if not yet due. `--dry-run` fetches and reports but writes nothing (no lease, items, queue rows or run records). Unknown or inactive names stop the run before any fetch.

Variables (names only): `SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `POLLER_CONTACT`, optional `POLLER_USER_AGENT`, and the optional `WORKER_*` tuning from worker-core. Exit codes: 0 completed (per-feed failures are reported, not fatal), 1 aborted or crashed (also recorded as a pipeline error), 2 invalid configuration or selection.

Polite polling (user agent with contact, per-host spacing, conditional requests, backoff) comes from worker-core and the fetchers. Each feed keeps its own poll interval; the 10-minute tick is only how often due feeds are looked for.

Design: `specs/014-news-scheduler-cron/`. Setup and the manual run: `docs/setup/manual-setup.md`.
