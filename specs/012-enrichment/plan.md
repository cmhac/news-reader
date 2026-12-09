# Implementation Plan: Enrichment worker

**Branch**: `012-enrichment` | **Date**: 2026-12-09 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/012-enrichment/spec.md`

## Summary

A one-shot Python batch worker, `services/enrichment`, that claims a bounded batch of due `enrichment_queue` entries, fetches each item's article page politely (robots.txt, per-domain spacing, identifying user agent, size and time caps), extracts Open Graph / Twitter / meta description tags, and writes only a short plain-text description and an image link back to the item, filling empty fields only. Failures back off exponentially. The queue's own `next_attempt_at` is used as a lease, as the feed claim functions do, so overlapping runs never share an entry and stuck entries recover. No contract or migration change. Decisions and rejected alternatives: [research.md](research.md); behaviour of each module: [data-model.md](data-model.md) and [contracts/](contracts/).

## Technical Context

**Language/Version**: Python 3.11+

**Primary Dependencies**: `httpx` (async HTTP, PostgREST calls); the standard library `html.parser` for the page head and `urllib.robotparser` for robots rules; worker-core interfaces (`RunLogger`, `ErrorHandler`, `Service`) and `news_reader_contracts` models

**Storage**: Supabase Postgres, only existing tables (`enrichment_queue`, `items`) through PostgREST with the service key from environment variables

**Testing**: pytest with saved HTML and robots fixtures, an in-memory fake queue store, a fake clock and a fake HTTP transport (`httpx.MockTransport`); never live sites. Tests before code.

**Target Platform**: Linux container, Render cron job every 5 to 10 minutes

**Project Type**: Python worker service in the monorepo (`services/enrichment`), a uv workspace member

**Performance Goals**: A run of 50 entries finishes inside the 3-minute budget and well under the shortest 5-minute interval

**Constraints**: Anonymous requests only; never store article text or images; user agent and contact come from environment variable names only; no secrets in the repo; no contract, migration or worker-core change

**Scale/Scope**: Hundreds of items a day in v0; one worker instance, but safe if two overlap

## Constitution Check

| Principle | Check | Status |
| --- | --- | --- |
| I Spec-driven | Specify, clarify done; tasks, analyze, implement, converge follow in this PR | Pass |
| II Humans merge | PR stays for Chris; agent never merges | Pass |
| III One agent file | No AGENTS.md; CLAUDE.md untouched | Pass |
| IV Strict phases | Phase 1 feature; data contract merged | Pass |
| V Contract is the source of truth | Uses generated models and existing tables; no contract edit. A claim SQL function would be nicer; noted as a follow-up request via the coordinator | Pass |
| VI Tests and coverage | Fixtures only, tests first, 100% on new lines, 90% floor | Pass |
| VII UI recordings | UI impact none | Pass (n/a) |
| VIII Content rules | Description tags only, 300 characters, image link only; anonymous, no paywall tricks; robots respected; identifiable user agent; backoff | Pass |
| IX Secrets | Env var names only in `.env.example` | Pass |
| X Gates identical | Same Lefthook and CI gates, workers scope | Pass |

**Post-design re-check**: unchanged; no violations, so no complexity tracking.

## Project Structure

### Documentation (this feature)

```text
specs/012-enrichment/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   └── modules.md
└── tasks.md   # created by /speckit-tasks
```

### Source Code (repository root)

```text
services/enrichment/
├── pyproject.toml            # uv workspace member news-reader-enrichment
├── .env.example              # variable names only
├── src/news_reader_enrichment/
│   ├── __init__.py
│   ├── config.py             # env settings, defaults
│   ├── types.py              # Preview, Entry, Outcome, RunReport, fetch errors
│   ├── extract.py            # HTML head -> Preview(description, image_url)
│   ├── robots.py             # robots.txt fetch/cache/check
│   ├── throttle.py           # per-domain spacing (in-run clock)
│   ├── backoff.py            # attempt delays, retry-after
│   ├── fetch.py              # polite page fetch with caps
│   ├── store.py              # QueueStore protocol + PostgREST implementation
│   ├── process.py            # one entry: decide, fetch, extract, outcome
│   ├── run.py                # one-shot batch drain with budget
│   └── __main__.py           # entry point (python -m news_reader_enrichment)
└── tests/
    ├── fixtures/             # saved HTML pages, robots files
    └── test_*.py
```

**Structure Decision**: One new service package under `services/`, in the existing `workers` scope. The root `pyproject.toml` gains the workspace member and source. The Render cron block is left to the environments and release work (assumption in the spec); this feature documents the command and variables.

## Complexity Tracking

No violations.
