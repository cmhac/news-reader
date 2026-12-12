# Implementation Plan: Day labels on older feed timestamps

**Branch**: `063-feed-day-labels` | **Date**: 2026-12-12 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/063-feed-day-labels/spec.md`

## Summary

Replace the clock-time-only `time` text on feed cards with a label computed from the item's feed time and the reader's local calendar date: clock time today, "Yesterday", "N days ago" (2 to 6), then a short date. The change is one pure function in `apps/client/src/feed/model.ts` used by `toView`, so every card kind and the pinned newsletters get it. No contract, database or design-system change.

## Technical Context

**Language/Version**: TypeScript (client), React

**Primary Dependencies**: none new (uses `Date` and `toLocaleDateString`)

**Storage**: N/A

**Testing**: Vitest unit tests (`apps/client/src/feed/model.test.ts`), Playwright UI test in `apps/client/tests/ui/`

**Target Platform**: web, iOS, Android, desktop shells (same client)

**Project Type**: web app (monorepo)

**Performance Goals**: N/A

**Constraints**: calendar-day arithmetic on local dates, not 24h windows; DST-safe

**Scale/Scope**: one function, one call site

## Constitution Check

Spec Kit used; tests first with 100% changed-line coverage; frontend change gets visual QA in light, dark and e-ink plus a recording; no contract change; Chris merges. No violations.

## Project Structure

### Documentation (this feature)

```text
specs/063-feed-day-labels/
├── plan.md
├── research.md
├── quickstart.md
└── tasks.md
```

### Source Code (repository root)

```text
apps/client/src/feed/model.ts          # new timeLabel(date, now); toView uses it
apps/client/src/feed/model.test.ts     # unit tests for each bucket, DST, midnight
apps/client/tests/ui/feed-day-labels.spec.ts   # cards and pinned newsletters show labels
```

**Structure Decision**: keep logic next to `clockTime`/`dayLabel`; `clockTime` stays (also used by feed states).

## Complexity Tracking

None.
