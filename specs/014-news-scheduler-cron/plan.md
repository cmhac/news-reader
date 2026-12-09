# Implementation Plan: News scheduler cron jobs

**Branch**: `014-news-scheduler` | **Date**: 2026-12-09 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/014-news-scheduler-cron/spec.md`

## Summary

A new Python package `services/scheduler` (`news_reader_scheduler`) with three commands: `ingest` (claim due feeds, run the news fetchers on worker-core, store items, queue enrichment), `enrich` (one drain of the enrichment queue, delegating to the existing `news_reader_enrichment`) and `once` (ingest, then enrich). Two Render cron blocks per environment run `ingest` and `enrich` every 10 minutes. The same commands, with `--sources`, `--force` and `--dry-run`, are the manual run against `news-reader-dev`. No contract, migration or worker-core change; it works with the current claim function and look-up-then-insert storage.

## Technical Context

**Language/Version**: Python 3.11 or newer (workspace default)

**Primary Dependencies**: `news-reader-worker-core` (run_pass, PostgrestStorage, WorkerSettings), `news-reader-news-fetchers` (news_fetcher_factory, enrichment_request), `news-reader-enrichment` (run_once), `news-reader-contracts`, `httpx` (already pinned in the workspace)

**Storage**: Supabase Postgres through PostgREST with the secret key; tables `sources`, `feeds`, `items`, `enrichment_queue`, `worker_runs`, `feed_runs`, `pipeline_errors`; no schema change

**Testing**: pytest with fake transports and `FakeStorage` from worker-core; fixtures only, never live sites; 100% line and branch coverage on the package

**Target Platform**: Render cron jobs (native Python runtime built with uv) and a developer or Chris's own machine for the manual run

**Project Type**: Python worker service in the monorepo, a uv workspace member

**Performance Goals**: A pass stops claiming after 7 minutes (default `--budget 420`) inside the 10-minute tick; one batch of 50 feeds finishes in about 1 to 2 minutes at the default concurrency

**Constraints**: Polite polling is inherited from worker-core and the fetchers; no secrets in the repo or `render.yaml`; variable names `SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `POLLER_CONTACT`, optional `POLLER_USER_AGENT`; no new environment variable

**Scale/Scope**: Tens to low hundreds of feeds, hundreds of new items a day in v0

## Constitution Check

| Principle | Check | Status |
| --- | --- | --- |
| I Spec-driven | Specify and clarify done, spec approved by Chris; tasks, analyze, implement, converge follow in PR 22 | Pass |
| II Humans merge | PR stays for Chris; the agent never merges | Pass |
| III One agent file | No AGENTS.md | Pass |
| IV Strict phases | Phase 1 feature on merged worker-core, fetchers, source admin and enrichment | Pass |
| V Contract is the source of truth | No contract, migration or worker-core edit. Uses generated models and existing tables. The leased enrichment claim and insert-ignore functions belong to spec 013 (PR 20); adopting them is a later one-line swap | Pass |
| VI Tests and coverage | Tests first, fixtures only, 100% on new lines, floor ratchet for the new package | Pass |
| VII UI | No UI | N/A |
| VIII Content rules | Stores only metadata; no article text; polite polling; manual run follows the same rules | Pass |
| IX Secrets | Names only; secrets use `sync: false` or the environment group; `pnpm gate secrets` and `deploy-config` stay green | Pass |
| X Gates | Same gates; new package picked up by the workers scope | Pass |

Post-design re-check: unchanged, all pass.

## Project Structure

### Documentation (this feature)

```text
specs/014-news-scheduler-cron/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/cli.md
└── tasks.md             # /speckit-tasks
```

### Source Code (repository root)

```text
services/scheduler/
├── pyproject.toml
├── README.md
├── src/news_reader_scheduler/
│   ├── __init__.py
│   ├── __main__.py      # `python -m news_reader_scheduler <command>`
│   ├── cli.py           # argument parsing, exit codes, the three commands
│   ├── ingest.py        # budgeted passes, summary
│   ├── scoped.py        # ScopedStorage: --sources, --force, --dry-run, failure recording
│   ├── enqueue.py       # after_store hook and the repair sweep for enrichment_queue rows
│   └── report.py        # IngestReport and its printed summary
└── tests/
render.yaml              # + 4 cron services (news-ingest-dev/prod, news-enrich-dev/prod)
pyproject.toml           # workspace member and source for the new package
uv.lock
docs/setup/manual-setup.md   # the manual run and the Render setup note
docs/ (plan polling 5 -> 10 where the repo says it)
```

**Structure Decision**: One package with three small modules over worker-core's public API. `scoped.py` wraps any `Storage` (decorator), so the production path and the manual path run the same `run_pass`.

## Complexity Tracking

None. The only judgment call is the repair sweep (research R4), which exists because worker-core calls `after_store` only when a feed stored new items.
