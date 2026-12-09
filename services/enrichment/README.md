# Enrichment worker

One-shot batch job: `uv run python -m news_reader_enrichment`. Claims up to a batch of due `enrichment_queue` entries, reads each article page's Open Graph / Twitter / meta description tags and fills the item's empty `description` and `image_url`. Then it exits. Run it from a Render cron job every 5 to 10 minutes.

Variables (names only; the shared worker names are in `services/.env.example`): `SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `POLLER_USER_AGENT`, `POLLER_CONTACT`. Optional tuning, with defaults: `ENRICHMENT_MIN_DOMAIN_INTERVAL_SECONDS` (5), `ENRICHMENT_BATCH_SIZE` (50), `ENRICHMENT_TIME_BUDGET_SECONDS` (180), `ENRICHMENT_MAX_ATTEMPTS` (5).

It never: sends credentials or cookies, bypasses paywalls, fetches robots-disallowed paths, stores article text or images, or writes anything but the two item fields.

Design: `specs/012-enrichment/`.
