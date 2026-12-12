---

description: "Tasks for spec 063: day labels on older feed timestamps"
---

# Tasks: Day labels on older feed timestamps

**Input**: Design documents from `/specs/063-feed-day-labels/`

**Prerequisites**: plan.md, spec.md, research.md, quickstart.md

**Tests**: Required by the constitution (tests first).

## Format: `[ID] [P?] [Story] Description`

## Phase 1: Setup

- [x] T001 Confirm `.specify/feature.json` points at `specs/063-feed-day-labels` and `pnpm gate feature-context` prints spec 063

## Phase 2: Foundational

No foundational work: the change stays in `apps/client/src/feed/model.ts` (research).

## Phase 3: User Story 1 - See how old an item is at a glance (Priority: P1) 🎯 MVP

**Goal**: every feed card shows clock time for today, "Yesterday", "N days ago" (2 to 6), then a short date (spec FR-001 to FR-005).

**Independent Test**: cards from today, yesterday, 3 days, 10 days and last year show the expected text.

### Tests (write first, see them fail)

- [x] T002 [P] [US1] In `apps/client/src/feed/model.test.ts` add `timeLabel` tests: today clock time; 11 p.m. yesterday seen at 1 a.m. is "Yesterday"; 2 to 6 days ago; day 7 gives "Dec 4" style; other year adds the year; future item gives clock time; a DST-change week still counts calendar days; `toView(...).model.time` uses it
- [x] T003 [P] [US1] New Playwright test `apps/client/tests/ui/feed-day-labels.spec.ts`: cards (news, newsletter, pinned unread newsletter) show the expected labels in light, dark and e-ink, with axe clean

### Implementation

- [x] T004 [US1] In `apps/client/src/feed/model.ts` add exported `timeLabel(date, now)` per research and use it for `time` in `toView`; keep `clockTime` and `dayLabel` unchanged
- [x] T005 [US1] If demo/example data in `apps/client/src/data/demoData.ts` needs older items so the UI test and recording show every label, add them there (not needed: the sample feed already spans today and yesterday; older labels are covered by unit tests)

## Phase 4: Polish & Cross-Cutting

- [x] T006 Run `pnpm lint`, `pnpm typecheck`, `pnpm test`; coverage floors and 100% changed-line coverage hold
- [x] T007 Run the `visual-qa` skill on the feed in light, dark and e-ink; `pnpm gate snug`; write `specs/063-feed-day-labels/visual-qa/report.json` with `pnpm gate qa-report --write`
- [x] T008 Run `/speckit-converge` and implement every convergence task, then bookkeeping, recording (`pnpm record:ui`) and one push
