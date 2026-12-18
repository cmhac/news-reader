---

description: "Task list for spec 104: Sources popup closes cleanly on phones"
---

# Tasks: Sources popup closes cleanly on phones

**Input**: Design documents from `/specs/104-fix-sources-popup-close/`

**Prerequisites**: plan.md, spec.md, research.md, quickstart.md

**Tests**: Required (constitution VI): written first and failing on main.

## Format: `[ID] [P?] [Story] Description`

## Phase 1: Setup

- [x] T001 Confirm `.specify/feature.json` points at this spec and the client tests run (`npx vitest run src/pages/SourceFilter.test.tsx` in apps/client)

## Phase 2: User Story 1 and 2 (P1): Sources button and dimmed area close the popup only

**Goal**: A tap on the Sources button or on the dimmed area closes the popup, stays closed, and opens nothing behind.

**Independent test**: phone touch tests in `source-filter-outside.spec.ts`.

- [x] T002 [P] [US1] [US2] Write a failing Playwright touch test (phone project, `page.touchscreen.tap`, no `force`): open the popup, tap the Sources button position, popup stays closed after 500 ms; tap again opens it, in apps/client/tests/ui/source-filter-outside.spec.ts
- [x] T003 [P] [US2] Write a failing Playwright touch test: open the popup, tap the dimmed area over a feed item, popup closes and the route is unchanged (no item opened), in apps/client/tests/ui/source-filter-outside.spec.ts
- [x] T004 [P] [US1] [US2] Write failing unit tests: a press whose target is the backdrop does not call `onClose`; the backdrop click does; presses elsewhere still call `onClose`, in apps/client/src/pages/SourceFilter.test.tsx
- [x] T005 [US1] [US2] Make the press listener in apps/client/src/pages/SourceFilter.tsx skip targets inside `.nr-backdrop`, until T002 to T004 pass

## Phase 3: User Story 3 (P2): spec 077 keeps working

- [x] T006 [US3] Run the spec 077 and spec 058 suites unchanged (`SourceFilter.test.tsx`, `source-filter-outside.spec.ts`, `source-filter-search.spec.ts`) and confirm they pass

## Phase 4: Polish

- [x] T007 Run `pnpm gate snug`, the Playwright UI suites and axe for the feed; review the feed with the popup open in light, dark and e-ink (visual-qa skill); write the report with `pnpm gate qa-report --write`
- [ ] T008 Run `/speckit-converge`, finish bookkeeping (tick tasks, README status), record with `pnpm record:ui`, publish the recording, comment the link and run `pnpm record:link`

## Dependencies

T002 to T004 can run in parallel; T005 follows them; T006 and T007 follow T005; T008 is last.

## Implementation strategy

One small change in one component; all stories are delivered together by T005.
