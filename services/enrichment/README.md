# Enrichment worker

One-shot batch job: `uv run python -m news_reader_enrichment`. Claims up to a batch of due `enrichment_queue` entries, reads each article page's Open Graph / Twitter / meta description tags and fills the item's empty `description` and `image_url`. Then it exits. Run it from a Render cron job every 10 minutes (`news-enrich-<env>`, see `services/scheduler`).

Variables (names only): the shared worker settings `SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `POLLER_CONTACT` (plus the optional `POLLER_USER_AGENT`, `WORKER_BATCH_SIZE` and `WORKER_LEASE_SECONDS` from worker-core). Enrichment-only tuning, with defaults: `ENRICHMENT_MIN_DOMAIN_INTERVAL_SECONDS` (5), `ENRICHMENT_TIME_BUDGET_SECONDS` (180), `ENRICHMENT_MAX_ATTEMPTS` (5). Exit codes: 0 done, 1 failed, 2 invalid configuration.

It never: sends credentials or cookies, bypasses paywalls, fetches robots-disallowed paths, stores article text or images, or writes anything but the two item fields.

Design: `specs/012-enrichment/`.
