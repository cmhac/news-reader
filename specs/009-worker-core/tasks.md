---

description: "Task list for the worker core feature"
---

# Tasks: Worker core

**Input**: Design documents from `/specs/009-worker-core/`

**Prerequisites**: plan.md, spec.md, research.md (D1 to D11), data-model.md, contracts/public-api.md, quickstart.md

**Tests**: Required (constitution VI). Every module's tests come first and must fail before the code that satisfies them. New lines need 100% coverage; the package floor is 90%. No test touches a live site, the real routine endpoint or a real secret.

**Organization**: Grouped by the spec's user stories. Field constraints are not repeated here: each task cites the field in `data-model.md` (written `data-model.md WorkerSettings.batch_size`) that holds the canonical rule.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependency on an unfinished task)
- **[Story]**: US1 to US6, matching the spec

## Path conventions

Source: `packages/worker-core/src/news_reader_worker_core/`. Tests: `packages/worker-core/tests/`. `interfaces.py` and `convert.py` are frozen and are never edited.

---

## Phase 1: Setup

- [x] T001 Add `httpx` (exact pin) to `packages/worker-core/pyproject.toml` dependencies and `pytest-asyncio` (exact pin) to the root dev group in `pyproject.toml`; set `asyncio_mode = "auto"` under `[tool.pytest.ini_options]`, register an `integration` marker; run `uv lock`.
- [x] T002 Verify the open facts from research.md and record a short "Verified" table appended to `specs/009-worker-core/research.md`: D1 and D2 (PostgREST accepts `Prefer: resolution=ignore-duplicates` without `on_conflict` on a table with partial unique indexes, and returns only inserted rows) by running them against the local Supabase stack if Docker is available, otherwise from PostgREST's documentation; and whether the `items` insert column set equals the `Item` model's fields. Change the affected decisions in the same commit if a fact is false.

---

## Phase 2: Foundational (blocks every story)

**Purpose**: Configuration, redaction, scheduling math, fingerprinting, the storage protocol and the fakes that every story's tests use.

- [x] T003 [P] Write failing tests `packages/worker-core/tests/test_settings.py`: defaults, ranges and required variables per `data-model.md WorkerSettings.batch_size`, `WorkerSettings.concurrency`, `WorkerSettings.lease_seconds`, `WorkerSettings.supabase_url`, `WorkerSettings.service_key`, `WorkerSettings.user_agent_contact`; `routine_enabled` true only for the exact value `true` (`data-model.md WorkerSettings.routine_enabled`); error names variables, never values; `repr` hides `service_key`, `routine_url`, `routine_token`.
- [x] T004 Implement `settings.py` (`WorkerSettings`, `SettingsError`, `from_env`) to pass T003.
- [x] T005 [P] Write failing tests `tests/test_redact.py`: `redact(text, secrets)` replaces every secret value and any `Bearer <token>` pattern, handles empty secrets, and is applied to log records through a `RedactingFilter`.
- [x] T006 Implement `redact.py` to pass T005.
- [x] T007 [P] Write failing tests `tests/test_backoff.py`: success gives now plus interval; failure n gives the doubling series capped at 6 hours with spread in [0.8, 1.2] (seeded rng); retry-after is a floor; the 24-hour fetch count for an always-failing 5-minute feed is at most 10 (spec SC-003).
- [x] T008 Implement `backoff.py` (`next_poll_at`) to pass T007.
- [x] T009 [P] Write failing tests `tests/test_fingerprint.py`: same fingerprint for the same bug with different messages and line numbers; different for a different function or type; skips frames from `site-packages`; falls back to the innermost frame; 64 lowercase hex per `data-model.md Fingerprint`; error type and top frame lengths fit the `pipeline_errors` limits.
- [x] T010 Implement `fingerprint.py` to pass T009.
- [x] T011 [P] Write failing tests `tests/test_storage_fake.py`: the `FakeStorage` behaves like the contract (claim leases and returns a target once, duplicate items are ignored and counted, run and feed-run records are kept, fire counting uses a one-hour window, `has_recent_success` follows research D6).
- [x] T012 Implement `storage.py` (`ClaimedTarget`, `TargetUpdate`, `Storage` protocol) and `testing.py` (`FakeStorage`, `FakeRoutine`, `FakeFetcher`, `FakeClock`) to pass T011.

**Checkpoint**: Pure pieces and the fake exist; every story can now be tested with no database.

---

## Phase 3: User Story 1 - A batch pass that does the chores (Priority: P1)

**Goal**: One entry point that claims, fetches, stores, logs and returns a status.

**Independent Test**: Seed `FakeStorage` with three due feeds and one not due, run a pass with `FakeFetcher`, and check fetched set, stored items, run records and exit code.

- [x] T013 [P] [US1] Write failing tests `tests/test_postgrest.py` with `httpx.MockTransport`: the request shapes for claim RPCs (`claim_due_feeds`, `claim_due_bluesky_follows` with batch size and lease), item insert with `Prefer: resolution=ignore-duplicates,return=representation` and no `on_conflict` (D2), fire accounting (`mark_fired`, `fires_in_last_hour`, `has_recent_success`) using the worker clock as the spec's clock-skew edge case states, target PATCH, run and feed-run inserts, `record_error` RPC, service-key headers present and never logged, non-2xx responses raise `StorageError` with the body redacted.
- [x] T014 [US1] Implement `postgrest.py` (`PostgrestStorage`, `StorageError`) to pass T013.
- [x] T015 [P] [US1] Write failing tests `tests/test_runs.py`: `DbRunLogger` start writes a `running` run before fetching, `log_feed_run` writes the entry, `finish_run` writes status, totals and error summary (`data-model.md` run fields from the contract tables), a stale `running` run is left untouched.
- [x] T016 [US1] Implement `runs.py` (`DbRunLogger`) to pass T015.
- [x] T017 [US1] Write failing tests `tests/test_runner.py` for `run_pass`: only due active targets are fetched; leased targets are not claimed twice; items go through `to_item` and are stored once; `not_modified` stores nothing; items failing conversion are skipped and counted; concurrency never exceeds the setting (`data-model.md WorkerSettings.concurrency`); one failing target does not stop the pass; a failing claim aborts with exit code 1 and closes the run as `error`; `after_store` is called with newly stored items; `test_full_pass` covers the quickstart scenario.
- [x] T018 [US1] Implement `runner.py` `run_pass` and `PassResult` to pass T017 (uses `DbRunLogger`, `to_item`, `next_poll_at`; the failure branch is completed in US2).

**Checkpoint**: A worker can run a pass end to end with fakes. This is the MVP.

---

## Phase 4: User Story 2 - Failing feeds back off and recover (Priority: P1)

**Goal**: Failure counts, backoff, validators and retry-after are applied to the target row.

**Independent Test**: Fail a feed repeatedly with `FakeFetcher`; check the growing `next_poll_at`, then succeed and check the reset.

- [x] T019 [US2] Add failing tests to `tests/test_runner.py` (`test_backoff_*`): failures increment and delay; success resets failures to zero and uses the interval; `FetchFailure.retry_after_seconds` is a floor; new etag and last_modified are saved; `last_success_at` and `last_item_at` are written only as the table defines in `data-model.md` (target outcome table).
- [x] T020 [US2] Implement the target update step in `runner.py` (building `TargetUpdate` from the outcome table in `data-model.md`) and `FetchFailure` (defined in `http.py`, see `contracts/public-api.md`), to pass T019.

---

## Phase 5: User Story 3 - Every run and feed outcome is recorded (Priority: P2)

**Goal**: Feed runs carry status, HTTP status, counts, latency and error messages; runs carry totals.

**Independent Test**: Run a pass with one success, one not-modified and one failing feed and read back the records.

- [x] T021 [US3] Add failing tests to `tests/test_runner.py` (`test_records_*`): per-feed status values from the outcome table (`success`, `not_modified`, `error`, `timeout`), `http_status`, `item_count`, `new_item_count`, `latency_ms` from an injected clock, `error_message` redacted and truncated to the `feed_runs.error_message` limit; run totals equal sums; a crash after start leaves the run `running`.
- [x] T022 [US3] Implement feed-run and total accounting in `runner.py` to pass T021.

---

## Phase 6: User Story 4 - Failures recorded, deduplicated and reported once (Priority: P2)

**Goal**: `DbErrorHandler` per FR-009 to FR-014.

**Independent Test**: Handle repeated and different exceptions with `FakeStorage` and `FakeRoutine` and count stored errors and fires.

- [x] T023 [US4] Write failing tests `tests/test_errors.py`: repeat of the same fingerprint raises the count (via `record_error`); different frame gives a new record; fire only for a new fingerprint or stale service (research D6); never more than 5 fires per hour across 100 distinct errors (spec SC-005); 1,000 repeats cause at most one fire (SC-004); disabled or unconfigured means no call; endpoint failure is swallowed and logged redacted; storage failure inside `handle` never raises; the fire text is the last 60,000 characters of the traceback; `pipeline_errors.message` truncation per the contract (`data-model.md` fingerprint section); URL and token never appear in captured logs, stored records or exception text (spec SC-006, FR-014).
- [x] T024 [US4] Implement `errors.py` (`DbErrorHandler`, `RoutineClient`) to pass T023, wiring the handler into `run_pass` for contained failures.
- [x] T025 [US4] Add a failing then passing test in `tests/test_runner.py` that an unexpected (non-`FetchFailure`) feed exception reaches the handler once per failure and that the pass still ends with exit code 0; an HTTP-level `FetchFailure` is logged for the feed only, so publisher outages do not spam the routine.

---

## Phase 7: User Story 5 - Polite HTTP for fetcher authors (Priority: P2)

**Goal**: `PoliteClient` per FR-015.

**Independent Test**: Against `httpx.MockTransport` with a fake clock, check user agent, conditional headers, 304 mapping, host spacing and timeout.

- [x] T026 [US5] Write failing tests `tests/test_http.py`: user agent includes app name and `data-model.md WorkerSettings.user_agent_contact`; `If-None-Match` and `If-Modified-Since` are sent from the target; 304 gives `not_modified` with no body; same-host requests are spaced by `data-model.md WorkerSettings.min_host_interval_seconds` while different hosts are not delayed; `Retry-After` in seconds and as an HTTP date is parsed; 429 and 503 raise `FetchFailure` carrying it; timeout raises `FetchFailure(timed_out=True)` per `data-model.md WorkerSettings.fetch_timeout_seconds`; redirects are followed to a limit; response bodies over a size cap are refused.
- [x] T027 [US5] Implement `http.py` (`PoliteClient`, `PoliteResponse`, `FetchFailure`) to pass T026.

---

## Phase 8: User Story 6 - Runs as a loop or as a scheduled job (Priority: P3)

**Goal**: `run_loop` and `main` per FR-016 and FR-017.

**Independent Test**: Run `main` in one-shot and loop modes with fakes and a short interval and check exit codes and graceful stop.

- [x] T028 [US6] Write failing tests `tests/test_runner_modes.py`: `--once` runs one pass and exits with its code; `--loop` repeats with `data-model.md WorkerSettings.loop_interval_seconds`, claims again immediately after a full batch, survives an unexpected pass error, and stops on SIGTERM after finishing in-flight work and closing the run; missing configuration exits with code 2 naming variables only; an empty queue finishes inside 5 seconds (spec SC-009).
- [x] T029 [US6] Implement `run_loop` and `main` in `runner.py` (signal handling via an `asyncio.Event`, exit codes 0, 1, 2) to pass T028.

---

## Phase 9: Polish and cross-cutting

- [x] T030 Export every public name from `packages/worker-core/src/news_reader_worker_core/__init__.py` per `contracts/public-api.md`, with a test `tests/test_public_api.py` that asserts the exported names and that `interfaces.py` signatures are unchanged.
- [x] T031 [P] Add `packages/worker-core/tests/test_integration.py` marked `integration`: skips when the local Supabase stack is down; otherwise seeds three due feeds, runs a pass against a local mock publisher, and checks items, `feed_runs`, `worker_runs` and the lease; wire the marker to run in the existing contracts CI job only if that job already starts the stack, otherwise document how to run it.
- [x] T032 [P] Write `packages/worker-core/README.md`: what a worker author supplies, the fetcher rules from `contracts/public-api.md`, configuration table from `data-model.md`, the `FakeStorage` test pattern, and how to run as cron job or loop.
- [x] T033 Run the whole gate set (`pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm gate coverage`, `pnpm gate diff-coverage`, `pnpm gate contract-guard --all`, `pnpm gate spec-check`) and fix findings; record results in `specs/009-worker-core/quickstart.md` under "Results".

---

## Dependencies and order

Setup, then Foundational, then US1 (MVP). US2 and US3 extend `runner.py` after US1. US4 needs Foundational only for its logic but its wiring step (T024) needs US1's `run_pass`. US5 is independent of US1 and can run in parallel with US2 to US4. US6 needs US1. Polish is last.

Parallel examples: T003, T005, T007, T009 and T011 are different files and can be written together; T026 can be written while US2 is in progress.

## Implementation strategy

MVP is US1 on the fakes. Land each phase as its own commit with tests first and the hooks on. Push after Phase 3 so CI runs early.

---

## Phase 10: Convergence

- [x] T034 Add an integration test in `packages/worker-core/tests/test_integration.py` that seeds 60 due feeds on the local stack and runs two `run_pass` calls concurrently with a small batch size; assert every feed is fetched exactly once in total (SC-002 at reduced scale, US1/AC1) (partial)
- [x] T035 Add a test in `packages/worker-core/tests/test_runner.py` proving the run record is already `running` while the first feed is being fetched (US3/AC1) (partial)
- [x] T036 Run the whole gate set once more, record the results in `specs/009-worker-core/quickstart.md` under "Results", and mark T033 done (T033, partial)
