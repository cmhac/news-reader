# Implementation Plan: Unread counts match the pinned newsletters

**Branch**: `103-fix-pinned-unread-counts` | **Date**: 2026-12-18 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/103-fix-pinned-unread-counts/spec.md`

## Summary

The pinned "Unread newsletters" group holds unread, not hidden newsletters among each sender's 2 newest (spec 061). The unread counts come from the `feed_unread_counts` database function, which counts every unread newsletter. Plan: a migration replaces the function so a newsletter counts only when it is in its sender's 2 newest (same ordering as the client: `feed_time` newest first, ties by id), and the client's live count changes (`bump` in `useFeed`) apply only to newsletters in the pinned group. No shape change to the function, no schema change, no new screen.

## Technical Context

**Language/Version**: TypeScript (React/Ionic client), SQL (Postgres 17 via Supabase)

**Primary Dependencies**: existing: Vitest, Playwright, pgTAP

**Storage**: Postgres function replaced in a new migration; no table change

**Testing**: pgTAP database test, Vitest unit tests (useFeed counts, feedApi), Playwright UI regression test

**Target Platform**: web, iOS, Android, desktop (one client)

**Project Type**: web application (client + database)

**Performance Goals**: counts query stays one round trip; ranking is a window function over the reader's newsletters only (RLS-scoped view)

**Constraints**: function return type unchanged (so the client and generated types are untouched); contract schemas and version untouched

**Scale/Scope**: thousands of newsletters per reader

## Constitution Check

- I Spec-driven: yes (spec 103). II: Chris merges. III: CLAUDE.md only. IV: n/a.
- V Contract: no schema, table or type change; one function body changes. Migration ships with a database test.
- VI Tests first, regression test for the bug: pgTAP, Vitest and Playwright added before the code.
- VII UI: numbers only; Playwright suites, Snug, axe, visual-qa in all modes and a recording. No mockups needed (minor).
- VIII: no content change; newest-first ordering untouched.
- IX, X: nothing secret; CI as usual.

Result: passes, no violations.

## Project Structure

### Documentation (this feature)

```text
specs/103-fix-pinned-unread-counts/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
└── tasks.md
```

### Source Code (repository root)

```text
supabase/
├── migrations/20261218150000_pinned_unread_counts.sql   # new: replaces feed_unread_counts
└── tests/database/36_pinned_unread_counts.test.sql      # new

apps/client/
├── src/feed/useFeed.ts          # bump only for newsletters in the pinned group
├── src/feed/useFeed.test.tsx    # live-count cases
├── src/data/demoApi.ts          # sample app applies the same rule (if it computes counts)
└── tests/ui/feed-counts-match.spec.ts   # new: header, filter and group agree
```

**Structure Decision**: change the one function that defines unread counts so every place that shows a count (feed header, Sources filter, Sources page, newsletter view) follows one definition; keep the client's live adjustments consistent with it.

## Complexity Tracking

No violations.
