# Implementation Plan: Learn short-link services from outlets' own accounts

**Branch**: `123-learn-short-links` | **Date**: 2026-12-27 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/123-learn-short-links/spec.md`

## Summary

The Bluesky news job gains a guarded way to ask an unknown address where it redirects. When the answer is the outlet's own site, one database function remembers the service, links it to the outlet and asks for the outlet's past 7 days to be read again. Skipped link posts are kept for 7 days in a small table. The Admin functions count them, and Admin shows the warning, Check again, the learned services and the Add outlet note.

## Technical Context

**Language/Version**: Python 3.12 on Render (3.11 or newer), TypeScript (React, Ionic), PL/pgSQL (Postgres 17)

**Primary Dependencies**: none new. `httpx` 0.28.1 is already used.

**Storage**: Supabase Postgres. Three new tables, one new column on `source_accounts`

**Testing**: pytest with fakes and saved answers, pgTAP, Vitest, Playwright with axe, Snug

**Target Platform**: Render cron job every 10 minutes; Admin on web, phone and desktop

**Project Type**: background worker, hosted database, client app

**Performance Goals**: a normal pass stays under 2 minutes

**Constraints**: at most 10 unknown addresses a pass; 10 seconds a request in total; no request to a private address; no page ever read

**Scale/Scope**: tens of outlets today, 67 in the sample; at most about 400 link posts per outlet a week

## Constitution Check

Pass, before and after design.

- **I, II**: Chris approved the spec on Dec 27, 2026. Chris merges.
- **V**: Schemas change first, in this pull request. Contract 6.12.0 becomes 6.13.0 (additions only).
- **VI**: Tests first. Saved answers only, never live services. The migration ships with database tests.
- **VII**: Mockups approved with the spec. Visual review, copy review and recording before ready.
- **VIII**: No page is read or stored. The skip record holds addresses and times, not text. Requests are identifiable, spaced and few. Feed order is unchanged: a recovered story keeps its first post's time.
- **IX**: No secrets. The database key is never sent outside the database, which a test checks.

## Project Structure

### Documentation (this feature)

```text
specs/123-learn-short-links/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/{database,worker,admin-ui}.md
└── tasks.md
```

### Source Code (repository root)

```text
packages/contracts/schemas/
├── short-link-service.schema.json, short-link-service-kind.schema.json
├── outlet-short-link.schema.json, outlet-short-link-state.schema.json
├── skipped-link.schema.json
└── source-account.schema.json          reread_requested_at
supabase/
├── migrations/20261227160000_learn_short_links.sql
└── tests/database/45_learn_short_links.test.sql
services/news/bluesky/src/news_reader_news_bluesky/
├── links.py        what looks like a short link, known and general services
├── safe_http.py    new: refuses private addresses at the moment of connecting
├── shortlinks.py   follow a known service; ask an unknown address; total time limit
├── services.py     new: what is known per outlet, and what each answer means (pure)
├── ingest.py       asks, learns, records skips, reads 7 days again
├── store.py        reads and writes the new tables
└── report.py       learned and set-aside hosts in the printed report
apps/client/src/
├── data/adminApi.ts, demoAdmin.ts      new fields and calls, sample data
├── data/bluesky.ts                     the links behind an account's activity
├── pages/admin/skipped.ts              when to warn, and the Add outlet note (pure)
├── pages/admin/SkippedLinks.tsx        the warning and Check again
└── pages/admin/{format.ts,OutletDetail.tsx,AddOutlet.tsx}
```

**Structure Decision**: the existing worker, contract, database and client folders. No new package or service.

## Complexity Tracking

No violations.
