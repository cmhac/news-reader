# Quickstart: Enrichment worker

Prerequisites: `corepack enable && pnpm install` (installs uv dependencies).

1. Run the tests: `uv run pytest services/enrichment` (all offline, fixtures only).
2. Full gates for the scope: `pnpm gate ci-run --scope workers --base origin/main`.
3. Dry local run against a fake store is covered by `tests/test_run.py` (empty queue, batch limit, budget, crash recovery, overlapping runs).
4. Real run (dev project only, by hand): set `SUPABASE_URL`, `SUPABASE_SERVICE_KEY`, `ENRICHMENT_USER_AGENT`, `ENRICHMENT_CONTACT`, then `uv run python -m news_reader_enrichment`. Expected: exits 0, one run recorded, queue entries `done`.
