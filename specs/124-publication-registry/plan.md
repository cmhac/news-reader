# Implementation Plan: Publication registry

**Branch**: `124-publication-registry` | **Date**: 2026-12-27 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/124-publication-registry/spec.md`

## Summary

Each outlet gets a list of domain rules in place of its single domain, and a second way for stories to arrive: links that enough different people share on Bluesky. The existing 10-minute news job reads the official accounts first, then reads the public stream of Bluesky posts from where it stopped, keeps only links that match an outlet's rules, and lets the database count people and decide what is added. Admin gains the domains, suggestions and shared-links screens that Chris approved on Dec 27.

## Technical Context

**Language/Version**: Python 3.12 (news job), SQL and PL/pgSQL (Postgres 17 on Supabase), TypeScript (React, Ionic)

**Primary Dependencies**: one new: `websockets` 17.4 (BSD-3-Clause) in `news-reader-news-bluesky`

**Storage**: Supabase Postgres. Nine new tables, all closed to readers (see [data-model.md](data-model.md))

**Testing**: pytest with saved events and a stand-in stream, pgTAP, Vitest, Playwright with axe, Snug

**Target Platform**: Render cron (Starter), Supabase, and the Admin section on web, iOS, Android and desktop

**Project Type**: scheduled worker, hosted database and client app

**Performance Goals**: a normal pass reads 10 minutes of posts in under 15 seconds; shared-link reading never takes more than 120 seconds of a pass

**Constraints**: no new service; no request to a publisher; official accounts are always read first; no stranger's account ID stored, except inside an added story's picture address

**Scale/Scope**: 10 outlets now, planned for 100. About 40 posts a second, with bursts above 200 when people import old posts

## Constitution Check

Pass, before and after design, with one amendment.

- **I, II**: Spec and mockups approved by Chris on Dec 27. Chris merges.
- **V**: Schemas change first, in this pull request. Generated types are never edited by hand.
- **VI**: Tests first. The migration ships with database tests. No test uses the live stream.
- **VII**: Mockups approved. Visual review, copy review and recording before ready.
- **VIII**: Amended here (FR-035), 4.3.0 to 4.4.0. Share counts decide entry only. Feed order code is not touched. Only links, headlines, summaries and picture addresses are stored, as today.
- **IX**: The key that scrambles account IDs is made by Render (`generateValue`), and never enters the repository, the logs or the database.

**Pictures**: Chris chose to link to Bluesky's copy, so an added story's picture address holds one sharer's public account ID ([research.md](research.md) R7). The amendment to VIII and the Privacy page say so.

## Project Structure

### Documentation (this feature)

```text
specs/124-publication-registry/
├── plan.md, research.md, data-model.md, quickstart.md, tasks.md
├── contracts/{admin-api,worker-database,shared-reading}.md
└── design/                              approved mockups
```

### Source Code (repository root)

```text
packages/contracts/
├── schemas/                             new table and enum schemas (data-model.md)
└── data/general-sites.json              reviewed list of common platforms by kind, used by job and app
supabase/
├── migrations/<time>_publication_registry.sql
└── tests/database/<n>_publication_registry.test.sql
services/news/bluesky/src/news_reader_news_bluesky/
├── rules.py                             which outlet an address belongs to (pure)
├── headline.py                          headline clean-up and comparison (pure)
├── dated.py                             the date in a story address (pure)
├── stream.py                            the public stream: connect, resume, stop
├── shares.py                            the shared-links stage of a pass
├── suggest.py                           counts official links by site and section, for domains added or suggested
├── ingest.py, store.py, report.py, cli.py   use the above
└── links.py                             on_domain stays, for account proof only
services/source-admin/                   unchanged commands; main domain kept in step by the database
render.yaml                              SHARER_KEY for news-ingest-dev and -prod
apps/client/src/
├── data/{adminApi,demoAdmin,domainRules}.ts
├── pages/admin/{OutletDetail,AddOutlet,OutletsTab,RunDetail,format}
├── pages/admin/{Domains,AddDomain,SharedLinks,SharedStories}.tsx
└── pages/Privacy.tsx
.specify/memory/constitution.md          principle VIII
```

**Structure Decision**: the existing worker, contract, database and client folders. No new package or service.

## Dependency on spec 123

Spec 123 changes the same job and the same Admin screens and lands first. It has only its spec today. This branch merges `main` once 123 is in, then builds on what it shipped:

- `rules.py` replaces every `on_domain(address, account.domain)` check that decides whether a story is kept, including the ones 123 adds. A shortener is learned when a link ends on any address the outlet's rules own.
- The short-link services marked as one outlet's own are the only ones followed in strangers' posts.
- Migration and database test numbers are chosen after that merge.

Work that touches none of 123's files (`rules.py`, `headline.py`, `dated.py`, `stream.py`, the site list, schemas and the new tables) can be built before it lands.

## Complexity Tracking

No violations.
