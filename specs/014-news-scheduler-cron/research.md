# Research: News scheduler cron jobs

## R1 Where the pass logic lives

Decision: reuse `run_pass` unchanged and call it from `ingest.py` with a wrapped storage, an `after_store` hook and a `stop` event.
Rationale: run_pass already claims, fetches, stores, logs `worker_runs` and `feed_runs`, contains per-feed failures and records unexpected errors. Per-source failures return a normal result (exit 0); only an aborted pass has `exit_code` 1.
Alternatives: forking the runner (duplicates tested code); adding options to worker-core (forbidden here and unnecessary).

## R2 The 7-minute budget

Decision: a timer sets the `stop` event after `--budget` seconds (default 420). `run_pass` checks `stop` before starting each target, so in-flight fetches finish. `ingest` repeats passes while a pass claimed a full batch and the budget is not spent.
Rationale: bounded, no kill mid-write. Feeds not reached keep their `next_poll_at`, so they stay due for the next tick; claimed-but-skipped targets (leased) become due again when the 300 s lease ends.
Alternatives: `asyncio.wait_for` on the whole pass (cancels mid-write).

## R3 Sources, force and dry-run

Decision: `ScopedStorage` wraps a `Storage`.
- `--sources a,b` or `--sources-file`: values match `sources.slug` or `sources.id`. An unknown or inactive name fails before any fetch (exit 2) and names the bad value. `claim` selects `feeds` of those sources with `active=true` and `kind` in rss, atom, sitemap; unless `--force`, only rows with `next_poll_at` null or past. It leases them (PATCH `next_poll_at = now + lease`) like `claim_due_feeds` does.
- `--force` without `--sources` is refused (it would fetch every feed).
- `--dry-run`: `claim` only reads (no lease), `insert_items`, `update_target`, run and feed-run writes are no-ops; fetching still happens (reads only), and the report says what would be stored and queued.
Rationale: the claim function has no subset parameter and the contract may not change here.
Alternatives: a new SQL function (contract change, owned by spec 013).

## R4 Queueing enrichment and the repair sweep

Decision: the `after_store` hook converts each stored `Item` back to the fetchers' rule (no description or no image), looks up the stored item ids with one GET per source on `external_id=in.(...)`, and POSTs `enrichment_queue` rows `{item_id, kind: open_graph, domain}` with `on_conflict=item_id,kind` and `resolution=ignore-duplicates`. The unique constraint on `(item_id, kind)` is a plain constraint, so PostgREST's ignore-duplicates works (the 409 problem in worker-core is only for the partial indexes on `items`).
`run_pass` calls the hook only when a feed stored new items, so an item stored while queueing failed would never be revisited. A bounded repair sweep at the end of `ingest` fixes that: GET `items` with `platform=news`, description or image missing, embedded `enrichment_queue(id)` null, newest first, limit 200, then the same insert. Counted separately in the report.
Rationale: satisfies FR-002/FR-003 and the edge case "queue failure is fixed by the next pass".
Alternatives: reading `RawItem`s (not available to `after_store`); an SQL anti-join function (contract change).

## R5 Entry points and Render

Decision: `python -m news_reader_scheduler ingest|enrich|once`. `enrich` calls `news_reader_enrichment.__main__.main()` so its behaviour, budget (180 s) and exit codes stay in one place. Render: four `type: cron` services (`news-ingest-dev`, `news-enrich-dev`, `news-ingest-prod`, `news-enrich-prod`), schedule `*/10 * * * *`, native Python runtime, `buildCommand` installs uv and runs `uv sync --frozen --no-dev --package news-reader-scheduler`, `startCommand` runs the command with `uv run --no-sync`. Each service takes `fromGroup: news-reader-<env>-env`. Names end with `-dev`/`-prod` as `deploy-config` requires.
Rationale: no Dockerfile exists; Render's native Python runtime builds from the repo root. Chris creates the services and sets values by hand (constitution IX).
Alternatives: Docker (adds a build artifact nobody has); one service running `once` (a long enrichment drain would delay ingest; two jobs overlap safely through leases).

## R6 Configuration

Decision: no new environment variables. Budget and spacing come from flags with defaults. The shared worker settings already name `SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `POLLER_CONTACT`, `POLLER_USER_AGENT` in `deploy/required-env.yaml` and `services/.env.example`; the consumers entry is checked and reworded to say the scheduler uses them.

## R7 Summary and exit codes

Decision: `IngestReport` is built from `PassResult` plus the failures `ScopedStorage` sees in `insert_feed_run` (feed id, host, status, message already redacted by worker-core). Printed as plain lines, secrets never included. Exit 0 pass completed (feed failures included), 1 pass aborted or unexpected crash, 2 invalid configuration or invalid source selection.
