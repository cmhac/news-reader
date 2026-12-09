---

description: "Task list for the enrichment worker"
---

# Tasks: Enrichment worker

**Input**: Design documents from `/specs/012-enrichment/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/modules.md

**Tests**: Required (constitution VI). Within each story, tests come first and must fail before the code is written. All tests are offline: saved HTML and robots fixtures, fake clock, fake store, `httpx.MockTransport`.

## Format: `[ID] [P?] [Story] Description`

Paths are relative to the repository root. Service root: `services/enrichment/`. Package: `services/enrichment/src/news_reader_enrichment/`.

## Phase 1: Setup

- [X] T001 Create the uv workspace member `services/enrichment/pyproject.toml` (name `news-reader-enrichment`, dependency `httpx` pinned exactly, `news-reader-contracts`, `news-reader-worker-core`), package skeleton `src/news_reader_enrichment/__init__.py` and `py.typed`, add it to `members` and `tool.uv.sources` in the root `pyproject.toml`, run `uv lock`
- [X] T002 [P] Add `SUPABASE_URL` to `services/.env.example` and `deploy/required-env.yaml` (the other names already exist there; tuning names live in the README) and a short `services/enrichment/README.md` (command, variables, what it never does)
- [X] T003 [P] Save fixtures under `services/enrichment/tests/fixtures/`: HTML pages (full Open Graph, Twitter-only, meta-description-only, no tags, relative image, protocol-relative image, long description with markup and entities, login wall without tags, huge head) and robots files (allow all, disallow article path, crawl-delay, empty)

## Phase 2: Foundational (blocks all stories)

- [X] T004 [P] Write tests then implement `config.py` (`Settings.from_env`, defaults: interval 5 s, batch 50, budget 180 s, max attempts 5, lease 5 min; missing user agent or contact is a startup error) in `services/enrichment/tests/test_config.py` and `src/news_reader_enrichment/config.py`
- [X] T005 [P] Define the in-memory types `Preview`, `Entry`, `Outcome`, `RunReport` and error classes `TemporaryFetchError`, `PermanentFetchError` in `src/news_reader_enrichment/types.py` per `data-model.md` (tests in `tests/test_types.py`)
- [X] T006 Write tests then implement the `QueueStore` protocol and its PostgREST implementation in `services/enrichment/tests/test_store.py` and `src/news_reader_enrichment/store.py`: optimistic exclusive claim with lease, expired `processing` recovered, domain-sibling delay, `mark_done` writing only empty `description` and `image_url` on items (`data-model.md` `items.description`, `items.image_url`), `mark_retry`, `mark_failed` (year-9999 `next_attempt_at`), `enrichment_queue.status`, `enrichment_queue.attempts`, `enrichment_queue.next_attempt_at`, `enrichment_queue.last_error` (truncated to 2,000) per `data-model.md`; also an in-memory `FakeStore` in `tests/fakes.py` used by later tests

## Phase 3: User Story 1 - Items gain a description and image (P1) MVP

**Goal**: A queued item gets its description and image link from page tags.

**Independent test**: Fake store + fake HTTP serving fixtures; one `process_entry` call fills the item and marks the entry done.

- [X] T007 [P] [US1] Write tests then implement `extract.py` (`extract_preview`, `clean_description`): tag priority, relative and protocol-relative image resolution, http(s) only, markup stripping, entity unescape, 300-character word-boundary cut, head-only parsing, image length limit per `data-model.md` `items.image_url`, in `tests/test_extract.py` and `src/news_reader_enrichment/extract.py`
- [X] T008 [P] [US1] Write tests then implement `fetch.py` `PageFetcher` (anonymous, user agent header, timeouts, 5 redirects, 256 KiB read cap, HTML-only content type, classification of statuses into temporary/permanent) in `tests/test_fetch.py` and `src/news_reader_enrichment/fetch.py`
- [X] T009 [US1] Write tests then implement `process.py` `process_entry`: skip fetch when item already complete, fill only empty fields, "nothing found" is done, never writes anything but the two fields (a test scans every write for article text), in `tests/test_process.py` and `src/news_reader_enrichment/process.py`

## Phase 4: User Story 2 - Polite to publishers (P1)

**Goal**: robots rules, per-domain spacing and an identifying user agent.

**Independent test**: Fake clock records request times per domain; disallowed paths are never requested.

- [X] T010 [P] [US2] Write tests then implement `robots.py` `RobotsCache` (per-run cache, 4xx allow, 5xx/timeout temporary failure, disallow) in `tests/test_robots.py` and `src/news_reader_enrichment/robots.py`
- [X] T011 [P] [US2] Write tests then implement `throttle.py` `DomainThrottle` (minimum interval per domain with injectable clock and sleep; other domains unaffected) in `tests/test_throttle.py` and `src/news_reader_enrichment/throttle.py`
- [X] T012 [US2] Wire robots and throttle into `process_entry`; add tests that disallowed entries are done without a fetch, that every request (including the robots request) carries the user agent and contact, and that spacing holds, in `tests/test_process_polite.py`

## Phase 5: User Story 3 - Failures back off (P2)

**Goal**: Temporary failures retry with growing delay; permanent ones stop.

**Independent test**: Simulated timeout, 429 with Retry-After, 5xx, 404, non-HTML; check status, attempts and next attempt time.

- [X] T013 [P] [US3] Write tests then implement `backoff.py` (`next_delay`, `parse_retry_after` for seconds and HTTP dates, 10 min doubling, 6 h cap, 24 h retry-after cap, give up at attempt 5) in `tests/test_retry_delay.py` and `src/news_reader_enrichment/backoff.py`
- [X] T014 [US3] Extend `process_entry` outcomes to `retry` and `give_up` and record the truncated error text, in `tests/test_process_failures.py` and `src/news_reader_enrichment/process.py`

## Phase 6: User Story 4 - Bounded, safe, observable runs (P2)

**Goal**: One-shot batch drain with budget, exclusive claims, run log and error handling.

**Independent test**: Fake store with a large queue and a crashing entry; stops at limits; overlapping runs never share entries.

- [X] T015 [US4] Write tests then implement `run.py` `drain`: batch limit, time budget, oldest-due-first, round-robin by domain so one slow domain does not delay others, sibling delay after each claim, crash recovery via lease, empty queue succeeds, in `tests/test_run.py` and `src/news_reader_enrichment/run.py`
- [X] T016 [US4] Write tests then implement `__main__.py` and a small adapter for worker-core's `RunLogger` and `ErrorHandler` (service `news`, instance `enrichment`; counts seen and written; unexpected error goes through the handler then exit code 1) in `tests/test_main.py` and `src/news_reader_enrichment/__main__.py`; the adapter is replaced by worker-core's real implementations on rebase onto 009
- [X] T017 [US4] Add an overlap test with two concurrent `drain` calls on one fake store proving no entry is claimed twice, in `tests/test_overlap.py`

## Phase 7: Polish and cross-cutting

- [X] T018 Run `pnpm gate ci-run --scope workers --base origin/main`; fix lint, mypy strict, ruff, coverage floor and 100% changed-line coverage failures with real tests
- [X] T019 Confirm no change touches `packages/contracts*`, `supabase/` or `packages/worker-core` (guard), update `.env.example`, and fill the pull request description (skills run, clarifications, follow-ups: claim SQL function, Render cron block, queue creation by the news fetcher)

## Dependencies

Setup (T001-T003) → Foundational (T004-T006) → US1 (T007-T009) → US2 (T010-T012, needs T009) → US3 (T013-T014, needs T009) → US4 (T015-T017, needs T012 and T014) → Polish. US2 and US3 can run in parallel after US1. MVP is US1.

## Parallel examples

- T002 and T003 together; T004 and T005 together; T007 and T008 together; T010 and T011 together.

## Phase 8: Convergence

- [X] T020 Give up with a clear error, without any request, when a claimed entry has no page address (the joined item is missing), in `services/enrichment/src/news_reader_enrichment/process.py` with a test in `services/enrichment/tests/test_process.py` per Edge Cases, item deleted between queueing and processing (partial)
- [X] T021 Add a run-level test that scans every item write made during a full drain and proves only a description of at most 300 characters and an http(s) image link are ever written, never page body text, in `services/enrichment/tests/test_run.py` per SC-004 and FR-007 (partial)

## Phase 9: Stack on worker-core

- [X] T022 Merge `009-worker-core` into this branch and replace the PostgREST run-log and error-handler adapter (`runlog.py`, removed) with `DbRunLogger` and `DbErrorHandler` over `PostgrestStorage`, `WorkerSettings` for shared configuration, and exit code 2 for invalid configuration, in `services/enrichment/src/news_reader_enrichment/` with tests updated per FR-014 and Assumptions (worker-core)
