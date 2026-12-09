# Implementation Plan: Worker core

**Branch**: `009-worker-core` | **Date**: 2026-12-09 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/009-worker-core/spec.md`

## Summary

Fill in `packages/worker-core` so every worker is a fetcher plus a name. New modules sit beside the frozen `interfaces.py` and `convert.py`: validated settings from the environment, a `Storage` protocol with a PostgREST implementation (Supabase REST with the service role) and an in-memory fake, backoff scheduling, an error fingerprint, a database-backed `RunLogger` and `ErrorHandler` (with a capped, default-off routine fire), a polite HTTP client, and a runner that does one batch pass or loops it. Design choices and rejected alternatives are in [research.md](research.md); the public surface is in [contracts/public-api.md](contracts/public-api.md); internal types are in [data-model.md](data-model.md); validation steps are in [quickstart.md](quickstart.md).

## Technical Context

**Language/Version**: Python 3.11+ (async)

**Primary Dependencies**: `httpx` (PostgREST calls, the routine fire and the polite client, one library for all three), the existing `news-reader-contracts` (pydantic v2). No Supabase SDK.

**Storage**: Supabase Postgres through its REST API with the service role key. No new tables or functions; uses `claim_due_feeds`, `claim_due_bluesky_follows`, `record_pipeline_error`, and ordinary table access for `items`, `feeds`, `worker_runs`, `feed_runs`, `pipeline_errors`.

**Testing**: pytest and `pytest-asyncio` (dev dependency), `httpx.MockTransport` for HTTP, the in-memory `FakeStorage` for logic, and one integration test module against the local Supabase stack that skips with a clear message when the stack is not running (CI's contracts job already starts it).

**Target Platform**: Linux containers on Render (cron job or background worker)

**Project Type**: Shared Python library inside the monorepo

**Performance Goals**: A pass over an empty queue exits in under 5 seconds (SC-009); 1,000 due feeds are claimed in batches and fetched with bounded concurrency without exhausting memory

**Constraints**: `interfaces.py` unchanged; no contract shape, table or function added; secrets only from the environment and never logged; no live network in tests; 100% coverage of new lines, floor 90%

**Scale/Scope**: About 12 modules, roughly 1,200 lines plus tests; hundreds of feeds in v0

## Constitution Check

| Principle | Check | Status |
| --- | --- | --- |
| I Spec-driven | Specify, clarify done on branch `009-worker-core`; plan, tasks, analyze, implement, converge follow | Pass |
| II Humans merge | PR opened ready for review, assigned to Chris, never merged by an agent | Pass |
| III One agent file | No AGENTS.md | Pass |
| IV Strict phases | Phase 1 feature; data contract (007) merged | Pass |
| V Contract is source of truth | No shape defined here; all models imported from `news_reader_contracts`; `interfaces.py` untouched; a missing contract need goes to the coordinator | Pass |
| VI Tests and coverage | Tests before code per task; fetchers' fixtures rule satisfied by fakes; no live sites | Pass |
| VII UI | UI impact none | n/a |
| VIII Content rules | Polite client: identifiable user agent, conditional requests, backoff, per-host spacing; no retention; no article text handled | Pass |
| IX Secrets | Routine URL, token and service key read from env only, redacted from logs, errors and tracebacks (tested) | Pass |
| X Gates identical | Uses the existing workers scope (ruff, mypy, pytest); no new gate | Pass |

**Post-design re-check**: unchanged. No complexity deviations.

## Project Structure

### Documentation (this feature)

```text
specs/009-worker-core/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/public-api.md
├── checklists/requirements.md
└── tasks.md
```

### Source Code (repository root)

```text
packages/worker-core/
├── pyproject.toml                      # adds httpx; pytest-asyncio is a root dev dependency
├── src/news_reader_worker_core/
│   ├── interfaces.py                   # unchanged (contract-guarded)
│   ├── convert.py                      # unchanged
│   ├── settings.py                     # WorkerSettings.from_env, validation, redaction
│   ├── redact.py                       # secret scrubbing for logs, messages, tracebacks
│   ├── backoff.py                      # next_poll_at on success and failure, retry-after
│   ├── fingerprint.py                  # service + type + top own frame -> sha256
│   ├── storage.py                      # Storage protocol, ClaimedTarget, FeedUpdate
│   ├── postgrest.py                    # PostgrestStorage over httpx
│   ├── runs.py                         # DbRunLogger (RunLogger)
│   ├── errors.py                       # DbErrorHandler (ErrorHandler), routine client
│   ├── http.py                         # PoliteClient: user agent, conditional GET, host spacing
│   ├── runner.py                       # run_pass, run_loop, run_worker, exit codes
│   ├── testing.py                      # FakeStorage, FakeRoutine, FakeFetcher, helpers
│   └── __main__.py                     # none (each worker has its own entry module)
└── tests/                              # one test module per source module, plus integration
```

**Structure Decision**: One library package, flat modules, no sub-packages. Storage is a protocol so the pass, logger and error handler are tested against the fake; the PostgREST class is tested with `httpx.MockTransport` for request shapes and once against the local stack.

## Complexity Tracking

No violations.
