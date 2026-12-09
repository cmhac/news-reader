# Implementation Plan: News fetchers

**Branch**: `010-news-fetchers` | **Date**: 2026-12-09 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/010-news-fetchers/spec.md`

## Summary

A Python package, `services/news/fetchers`, turns a feed address into validated raw news items. It is a thin layer on worker-core (spec 009): one `NewsFetcher` implementing the `Fetcher` protocol for the kinds `rss`, `atom` and `sitemap`, built on worker-core's `PoliteClient` (user agent, conditional requests, per-host spacing, size cap, Retry-After) and `FetchFailure`. This package adds the parsing (RSS/Atom and Google News sitemaps, link and date normalisation, safe XML, plain-text summaries), raw-gzip handling, a cookie-free transport wrapper and the enrichment hint. It never touches the database, never opens article pages and never stores article text. Tests use saved fixtures and an in-process fake transport.

## Technical Context

**Language/Version**: Python 3.11 or newer (the repo runs 3.13 locally)

**Primary Dependencies**: `httpx` (async client), `lxml` (tolerant XML parsing, HTML-to-text), `news-reader-contracts` and `news-reader-worker-core` (workspace)

**Storage**: N/A. No database access (FR-017)

**Testing**: pytest (asyncio mode from the root config) with `httpx.MockTransport` behind `CookielessTransport` as the fake server and a no-op sleep; fixtures in `services/news/fetchers/tests/fixtures/`. No new test dependencies, no network

**Target Platform**: Linux container on Render, one-shot cron job

**Project Type**: library inside the uv workspace (called by the scheduler feature)

**Performance Goals**: parsing a 500-entry feed takes well under a second; pacing and concurrency are worker-core's

**Constraints**: limits (timeouts, 5 MiB cap, per-host spacing, concurrency) come from worker-core `WORKER_*` settings. Safe against XML entity attacks; no cookies in either direction

**Scale/Scope**: about 150 feeds, up to a few hundred items each

## Constitution Check

| Rule | Status |
| --- | --- |
| I. Spec-driven | Pass: specify, clarify, plan, tasks, analyze, implement, converge all run on branch `010-news-fetchers` |
| V. Contract is the source of truth | Pass: items are built from the generated `RawItem`/`RawItemNews` models; no schema, migration or worker-core interface is edited. The `FetchTarget`/`FetchResult` shapes are used as they are; worker-core owns outcomes and run logging |
| VI. Tests and coverage | Pass: tests first per task order; floor 90% per package (the new package gets a 100/100/90 floor entry like its siblings); 100% on changed lines; fixtures only, no live site |
| VIII. Content rules | Pass: headline, short summary, link, image link, time only; no cookies or credentials; no article fetch; identifiable user agent; backoff and conditional requests |
| IX. Secrets | Pass: only variable names are documented; messages and logs never include headers, bodies or URL credentials |
| X. Gates | Pass: `services/**` is already in the workers scope; the Python gates discover the package from the workspace members |
| VII. UI | Not applicable (UI impact none) |

No violations; Complexity Tracking is empty. Re-checked after design: unchanged.

## Project Structure

### Documentation (this feature)

```text
specs/010-news-fetchers/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   └── package-api.md
└── tasks.md             # from /speckit-tasks
```

### Source Code (repository root)

```text
services/news/fetchers/
├── pyproject.toml                      # news-reader-news-fetchers; httpx, lxml and the two workspace packages
├── src/news_reader_news_fetchers/
│   ├── __init__.py                     # public API
│   ├── fetchers.py                     # NewsFetcher, CookielessTransport, news_fetcher_factory
│   ├── feed.py / sitemap.py            # RSS 0.9x/1.0/2.0 and Atom; Google News sitemap
│   ├── items.py / parsed.py            # RawItem builder, ParseResult
│   ├── links.py / dates.py / text.py   # normalisation helpers
│   ├── xmlsafe.py                      # decode and parse XML with recovery, no entity expansion
│   ├── errors.py                       # FailureClass and the safe-message builder
│   └── enrichment.py                   # enrichment_request
└── tests/
    ├── fixtures/                       # saved sitemaps and feeds, messy cases
    ├── fetch_helpers.py                # fake transport, settings, fetcher builder
    └── test_*.py                       # one file per module plus test_fetcher.py
```

**Structure Decision**: one package under `services/news/` named for the plan's `services/news/fetchers/` block. The package key for the coverage floor is `fetchers` (directory name, as the gate derives it). It is added to the root workspace members; the shared `uv.lock` is regenerated. The worker entry point (a later feature) calls `run_worker(Service.news_poller, news_fetcher_factory)`; this feature adds no entry point of its own.

## Complexity Tracking

None.
