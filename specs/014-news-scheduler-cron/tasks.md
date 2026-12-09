---

description: "Task list for the news scheduler cron jobs"
---

# Tasks: News scheduler cron jobs

**Input**: Design documents from `/specs/014-news-scheduler-cron/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/cli.md, quickstart.md

**Tests**: Required (constitution VI). Tests come first inside each story, use fakes and fixtures only, and the package needs 100% line and branch coverage.

**Organization**: Grouped by user story. Paths are relative to the repository root.

## Format: `[ID] [P?] [Story] Description`

## Phase 1: Setup

- [x] T001 Create the package `services/scheduler` (`pyproject.toml` depending on `news-reader-worker-core`, `news-reader-news-fetchers`, `news-reader-enrichment`, `news-reader-contracts`, `httpx==0.28.1`; `src/news_reader_scheduler/__init__.py`, `__main__.py`, `py.typed`; `tests/__init__.py`), add it to the workspace members and sources in the root `pyproject.toml`, and run `uv lock`
- [x] T002 [P] Write `services/scheduler/README.md` (commands, variables by name, exit codes, link to this spec)

## Phase 2: Foundational

**Purpose**: pieces every story uses.

- [x] T003 [P] Write tests for the CLI parsing and exit codes in `services/scheduler/tests/test_cli.py` (contracts/cli.md: commands, `--sources` split on commas and repeatable, `--sources-file` with comments, `--force` without a selection exits 2, `--budget` range, `enrich --dry-run` exits 2, missing variables exit 2 naming names only)
- [x] T004 Implement `services/scheduler/src/news_reader_scheduler/cli.py` and `__main__.py` to make T003 pass (argument parsing, `Selection` dataclass from data-model.md `Selection`, exit-code mapping; commands call into `ingest.py` and the enrichment `main`)
- [x] T005 [P] Write tests for `IngestReport` and its printed summary in `services/scheduler/tests/test_report.py` (the exact line shapes in contracts/cli.md; no secret value or full URL path printed)
- [x] T006 Implement `services/scheduler/src/news_reader_scheduler/report.py` (`IngestReport`, `FeedFailure` per data-model.md `IngestReport` and `FeedFailure`; `render()`)

## Phase 3: User Story 1 - Run one real ingest by hand on a few test sources (P1)

**Goal**: `ingest --sources ... [--force] [--dry-run]` stores items and queues enrichment for the chosen sources only; `enrich` and `once` work.

**Independent test**: against `FakeStorage` plus a fake PostgREST transport, run ingest on three sources: only those feeds are fetched, items stored, queue rows created exactly once, a second run adds nothing, dry-run writes nothing.

- [x] T007 [P] [US1] Write tests for `ScopedStorage` in `services/scheduler/tests/test_scoped.py`: slug and id matching, unknown or inactive source raises a selection error naming the value (research R3), claim returns only active feeds of rss/atom/sitemap kinds, not-yet-due feeds skipped unless `--force`, lease PATCH sent, dry-run claim sends no write, dry-run no-ops for `insert_items`, `update_target`, `create_run`, `insert_feed_run`, `finish_run`; `insert_feed_run` failures recorded for the report (data-model.md `feeds`, `sources`)
- [x] T008 [US1] Implement `services/scheduler/src/news_reader_scheduler/scoped.py` (`ScopedStorage` decorator over any worker-core `Storage`, PostgREST GETs and the lease PATCH through the inner client, `SelectionError`)
- [x] T009 [P] [US1] Write tests for the enqueue hook and repair sweep in `services/scheduler/tests/test_enqueue.py`: item needing enrichment (no description or no image) yields one row, complete item none, domain is the lowercase host, ids looked up per source in chunks, POST uses `on_conflict=item_id,kind` with ignore-duplicates, second call adds none, failure in the POST propagates to the caller, repair sweep selects news items with null embedded `enrichment_queue`, limit 200, and counts separately (data-model.md `enrichment_queue.item_id`, `enrichment_queue.kind`, `enrichment_queue.domain`)
- [x] T010 [US1] Implement `services/scheduler/src/news_reader_scheduler/enqueue.py` (`make_after_store(client, ...)`, `repair_sweep(...)`, using `news_reader_news_fetchers.enrichment_request` rules; research R4)
- [x] T011 [P] [US1] Write tests for `ingest` in `services/scheduler/tests/test_ingest.py`: three sources end to end with `FakeStorage`/`FakeFetcher` from worker-core testing, summary counts, exit code 0 when one feed fails and the others store, exit 1 when the pass aborts, budget stop (timer sets `stop`, report says stopped by budget, a second pass only when a full batch was claimed), repair sweep runs after the passes, `once` calls ingest then enrichment; dry-run reports the items it would store and the enrichment rows it would queue (computed from the fetched items and a read-only lookup) while writing nothing; only `kinds=("feed",)` are claimed (Bluesky ignored); the fetcher's user agent carries the contact from `POLLER_CONTACT` (FR-010, passed through worker-core settings)
- [x] T012 [US1] Implement `services/scheduler/src/news_reader_scheduler/ingest.py` (`run_ingest(settings, selection, budget, storage_factory, fetcher_factory, client)` using `run_pass` with `after_store`, `stop`; `run_once_all` for `once`; research R1 and R2) and wire the three commands in `cli.py`
- [x] T013 [US1] Write a test in `services/scheduler/tests/test_enrich.py` that `enrich` delegates to `news_reader_enrichment.__main__.main` and returns its exit code, then implement it in `cli.py` (research R5)
- [x] T014 [US1] Write `docs/setup/manual-setup.md` section "Run one real ingest" mirroring `quickstart.md` (dry run, real run, repeat, enrich, what to check in the dashboard), keeping the file's generated tables untouched

**Checkpoint**: manual run works against fakes; Chris runs the real one from quickstart.md.

## Phase 4: User Story 2 - New items arrive every 10 minutes (P2)

**Goal**: dev and prod run both jobs on a 10-minute schedule, defined in the blueprint, no secret values.

**Independent test**: `pnpm gate deploy-config` passes with the new blocks; a structural test finds the four services.

- [x] T015 [P] [US2] Write a structural test in `tooling/tests/deploy/scheduler-cron.test.ts` that `render.yaml` has `news-ingest-dev`, `news-enrich-dev`, `news-ingest-prod`, `news-enrich-prod` as `type: cron` under the matching environment with schedule `*/10 * * * *`, each referencing its environment group, with no `value:` for any name in `deploy/required-env.yaml` of kind secret
- [x] T016 [US2] Add the four cron services to `render.yaml` (native Python runtime, build with uv, start with `uv run --no-sync python -m news_reader_scheduler ingest` or `enrich`, `fromGroup: news-reader-<env>-env`)
- [x] T017 [P] [US2] Confirm `deploy/required-env.yaml` and `services/.env.example` already list `SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `POLLER_USER_AGENT`, `POLLER_CONTACT` (no new names, so no edit) and document the Render group values in `docs/setup/manual-setup.md`
- [x] T018 [US2] Write a test in `services/scheduler/tests/test_overlap.py` that two overlapping ingest passes on `FakeStorage` never fetch the same feed twice (lease) and never create duplicate queue rows; fix any gap found
- [x] T019 [US2] Add the unexpected-crash path test in `services/scheduler/tests/test_ingest.py` (exit 1, error handler called, no secret in output) and make it pass

## Phase 5: User Story 3 - Know what a run did (P3)

**Goal**: the summary and run records show counts and failures.

- [x] T020 [P] [US3] Extend `services/scheduler/tests/test_report.py` with a failing feed (HTTP 500 and a timeout) and check the failure lines and counts; adjust `report.py` and `scoped.py` recording as needed
- [x] T021 [US3] Add a test that the summary never contains `SUPABASE_SECRET_KEY` value, the contact address inside URLs of failures, or a feed URL query string, and fix any leak

## Phase 6: Polish and cross-cutting

- [x] T022 Update every place the repo says feeds are polled every 5 minutes to 10 (search `docs/`, `specs/` plan notes only where they describe the planned cadence for this pipeline, and `services/enrichment/README.md` wording "5 to 10 minutes"); the Claude Doc plan is edited by Chris's coordinator, note that in the PR description (FR-011)
- [x] T023 Run `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm check:tooling`, `pnpm gate deploy-config`, `pnpm gate secrets`; raise the coverage floor entry for `scheduler` as the ratchet requires
- [x] T024 Run the quickstart's dry-run against a local Supabase stack with the seed loaded, record the output in the PR description
- [x] T025 Push, watch the PR's checks until they finish (watch-ci skill), fix failures

## Dependencies and order

Setup, Foundational, then US1 (MVP), then US2 and US3 (independent of each other after US1's `ingest.py`), then Polish. Within a story, tests come before the code they cover. T008, T010 and T012 are sequential (each uses the previous); the test tasks marked [P] can be written together.

## Parallel examples

- T003, T005 together; T007, T009, T011 together (separate test files); T015 and T017 together.

## Implementation strategy

MVP is US1 (the manual run). US2 adds the deployed shape, US3 sharpens the report. Stop after US1 if time is short: the Render blocks are small.

## Phase 7: Convergence

- [x] T026 Add a test in `services/scheduler/tests/test_scheduler_ingest.py` that runs an ingest with a failing feed whose URL carries a path and query, then asserts the rendered summary and stdout contain no `SUPABASE_SECRET_KEY` value, no URL path or query, and no contact address, per SC-006 and T021 (partial)
