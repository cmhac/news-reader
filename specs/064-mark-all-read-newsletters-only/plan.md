# Implementation Plan: Mark all read for newsletters only

**Branch**: `064-mark-all-read-newsletters-only` | **Date**: 2026-12-12 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/064-mark-all-read-newsletters-only/spec.md`

## Summary

Make `mark_all_read` mark only newsletter items (database change in a new migration), and make the feed screen match: the button is hidden in an outlet's feed, enabled in the whole feed only when a newsletter is unread, and the confirmation and undo name the newsletter count. The demo API (used by tests and the landing page) mirrors the database rule.

## Technical Context

**Language/Version**: TypeScript (React/Ionic client), SQL (Postgres)

**Primary Dependencies**: existing client feed hooks; Supabase `mark_all_read` function

**Storage**: Postgres; one `create or replace function`, no table or contract change

**Testing**: Vitest + Testing Library (unit), Playwright UI suites, pgTAP database tests

**Target Platform**: web, iOS, Android, desktop (one client)

**Project Type**: web app with Supabase backend

**Performance Goals**: none beyond today

**Constraints**: older clients may still call the function with any filter; the database rule must hold for them

**Scale/Scope**: one function, one screen's header, two small components

## Constitution Check

- I Spec-driven: yes. II Chris merges: yes. V Contract: no schema or type change, so no `x-version` bump. VI Tests first and 100% changed-line coverage: planned. VII Visual QA and recording: minor UI change, planned. VIII Newest-first, no ranking: untouched. All pass; no violations.

## Project Structure

### Documentation (this feature)

```text
specs/064-mark-all-read-newsletters-only/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
└── tasks.md
```

### Source Code

```text
supabase/migrations/<ts>_mark_all_read_newsletters_only.sql   # new
supabase/tests/database/22_hidden_items.test.sql, 16/17 tests # updated
apps/client/src/data/demoApi.ts            # newsletters only
apps/client/src/feed/useFeed.ts            # newsletter unread for the button
apps/client/src/feed/counts.ts             # helper
apps/client/src/pages/Feed.tsx             # hide/disable button, wording
apps/client/src/pages/MarkAllRead.tsx      # "newsletters" wording
apps/client/tests/ui/                       # Playwright regression
```

**Structure Decision**: edit in place; no new modules.
