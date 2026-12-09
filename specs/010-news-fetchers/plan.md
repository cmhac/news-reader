# Implementation Plan: News fetchers

**Branch**: `010-news-fetchers` | **Date**: 2026-12-09 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/010-news-fetchers/spec.md`

## Summary

A new Python package, `services/news/fetchers`, turns a feed address into validated raw news items and runs a whole pass over about 150 feeds. It has two adapters (Google News sitemap, RSS/Atom) behind the worker-core `Fetcher` protocol, a shared polite HTTP client (conditional requests, per-host spacing, bounded retries, Retry-After, size cap, gzip), link and date normalisation, failure classification, and a one-shot batch runner that returns one outcome per feed. It never touches the database, never opens article pages and never stores article text. All tests run on saved fixtures and an in-process fake transport.

## Technical Context

**Language/Version**: Python 3.11 or newer (the repo runs 3.13 locally)

**Primary Dependencies**: `httpx` (async client), `lxml` (tolerant XML parsing, HTML-to-text), `news-reader-contracts` and `news-reader-worker-core` (workspace)

**Storage**: N/A. No database access (FR-017)

**Testing**: pytest with `httpx.MockTransport` as the fake server, an injectable clock and sleep so retry and spacing tests take no real time; fixtures in `services/news/fetchers/tests/fixtures/`. No new test dependencies, no network

**Target Platform**: Linux container on Render, one-shot cron job

**Project Type**: library inside the uv workspace (called by the scheduler feature)

**Performance Goals**: a pass over 150 feeds at about 1 s each finishes in under 60 s (SC-001)

**Constraints**: 20 feeds in flight, 2 per host, 1 s per-host spacing, 10 s connect and 30 s total request timeout, 5 MiB body cap, 2 retries, Retry-After up to 30 s, 240 s pass budget (FR-022). Safe against XML entity attacks

**Scale/Scope**: about 150 feeds, up to a few hundred items each

## Constitution Check

| Rule | Status |
| --- | --- |
| I. Spec-driven | Pass: specify, clarify, plan, tasks, analyze, implement, converge all run on branch `010-news-fetchers` |
| V. Contract is the source of truth | Pass: items are built from the generated `RawItem`/`RawItemNews` models; no schema, migration or worker-core interface is edited. The `FetchTarget`/`FetchResult` shapes are used as they are; richer per-feed outcome types live in this package |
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
├── pyproject.toml                      # news-reader-news-fetchers; depends on httpx, lxml and the two workspace packages
├── src/news_reader_news_fetchers/
│   ├── __init__.py                     # public API
│   ├── policy.py                       # FetchPolicy: limits and defaults, env overrides
│   ├── errors.py                       # FailureClass and the safe-message builder
│   ├── http.py                         # PoliteClient: user agent, conditional headers, retries, Retry-After, per-host limiter, size cap, gzip, redirects
│   ├── links.py                        # normalise_link: absolute, tracking params, fragment, scheme check
│   ├── dates.py                        # parse_published: RFC 822 and ISO 8601 to UTC, future-date rule
│   ├── text.py                         # plain_summary: HTML to text, entities, trimming at a word boundary
│   ├── xmlsafe.py                      # decode bytes and parse XML with recovery, no entity expansion, no network
│   ├── sitemap.py                      # SitemapFetcher (Google News sitemap)
│   ├── feed.py                         # FeedFetcher (RSS 0.9x/1.0/2.0 and Atom)
│   ├── outcome.py                      # FeedOutcome, BatchResult, status mapping to the feed run status
│   └── batch.py                        # run_batch: bounded concurrency, budget, de-duplication, cancellation
└── tests/
    ├── fixtures/                       # saved sitemaps and feeds, messy cases
    ├── test_*.py                       # one file per module plus test_batch_fake_server.py
    └── conftest.py                     # fake transport helpers, fake clock
```

**Structure Decision**: one package under `services/news/` named for the plan's `services/news/fetchers/` block. The package key for the coverage floor is `fetchers` (directory name, as the gate derives it). It is added to the root workspace members; the shared `uv.lock` is regenerated. The scheduler feature imports `run_batch` and the outcome types; this feature adds no entry point of its own.

## Complexity Tracking

None.
