# Quickstart: one real ingest on the dev database

Prerequisites: `pnpm install` (installs the Python workspace), spec 011's seed loaded into `news-reader-dev` (so sources and feeds exist), and these variables exported in your shell (values from Supabase and your own contact address; never commit them): `SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `POLLER_CONTACT`.

1. See what it would do, writing nothing:
   `uv run python -m news_reader_scheduler ingest --sources <slug1>,<slug2>,<slug3> --force --dry-run`
2. Run it for real on those sources:
   `uv run python -m news_reader_scheduler ingest --sources <slug1>,<slug2>,<slug3> --force`
   Expect the summary lines in [contracts/cli.md](contracts/cli.md); items appear in `items`, queue rows in `enrichment_queue`.
3. Run the same command again: `new 0`, no duplicate queue rows.
4. Work through the queue once: `uv run python -m news_reader_scheduler enrich`.
5. Check: in the Supabase dashboard, `items` has the new rows, `enrichment_queue` rows moved to `done` or have a `next_attempt_at` retry, `worker_runs` and `feed_runs` list the pass.

Scheduled setup (Chris, by hand): create the Render blueprint from `render.yaml`, fill each environment group, confirm `news-ingest-dev` and `news-enrich-dev` run every 10 minutes (see `docs/setup/manual-setup.md`).
