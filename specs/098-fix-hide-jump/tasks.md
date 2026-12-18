---

description: "Task list for spec 098: feed stays put when an item is hidden"
---

# Tasks: Feed stays put when an item is hidden

**Input**: Design documents from `/specs/098-fix-hide-jump/`

**Prerequisites**: plan.md, spec.md, research.md, quickstart.md

**Tests**: Required (constitution VI and FR-005): tests are written first and fail on main.

**Organization**: Tasks are grouped by user story.

## Format: `[ID] [P?] [Story] Description`

## Phase 1: Setup

- [x] T001 Write `.specify/feature.json` and confirm the client test setup runs (`npx vitest run src/pages/SwipeRow.test.tsx` in apps/client)

## Phase 2: Foundational

- [x] T002 [P] Write failing unit tests for the place-keeping helper (hidden ids are not leaving rows; Undo-restored ids are not arrivals; read leavers and new arrivals unchanged; mixed cases) in apps/client/src/pages/feedPlace.test.ts
- [x] T003 Implement the pure helper `pinnedChanges(before, after, hiddenIds)` returning `{ leaving, arrived }` in apps/client/src/pages/feedPlace.ts until T002 passes

**Checkpoint**: helper green with 100% coverage of its lines.

## Phase 3: User Story 1 - Hide without the list jumping (Priority: P1) 🎯 MVP

**Goal**: Hiding a pinned newsletter while scrolled leaves the rows above it in place.

**Independent Test**: phone project, 18 pinned unread newsletters, scrolled 600px, swipe-hide an on-screen pinned row: the row above moves under 2px.

- [x] T004 [P] [US1] Write failing Playwright tests in apps/client/tests/ui/feed-hide-steady.spec.ts: phone swipe-hide of a pinned row while scrolled (row above steady, row below takes its place), desktop ⋯ › Hide of a pinned row while scrolled, and a dated-list row hide while scrolled (control)
- [x] T005 [US1] In apps/client/src/pages/Feed.tsx remember ids the reader hid on this feed (from `feed.hiddenUndo`) and use `pinnedChanges` so hidden ids are left out of the spec 080 leaving-row anchors
- [x] T006 [US1] Add a Feed-level unit test that hides a pinned row (covers the new Feed.tsx lines) in apps/client/src/pages/FeedPinHide.test.tsx

## Phase 4: User Story 2 - Undo without moving the rows above (Priority: P2)

**Goal**: Undo restores the row without moving the rows above it.

**Independent Test**: after the US1 hide, tap Undo: the row above moves under 2px and the restored row is right below it.

- [x] T007 [US2] Add the Undo case to apps/client/tests/ui/feed-hide-steady.spec.ts (fails before T008)
- [x] T008 [US2] In apps/client/src/pages/Feed.tsx run spec 076's grow compensation only when `pinnedChanges` reports real arrivals

## Phase 5: User Story 3 - Existing place-keeping keeps working (Priority: P3)

**Goal**: Specs 076 and 080 behave as before.

**Independent Test**: their Playwright suites pass unchanged.

- [x] T009 [US3] Run apps/client/tests/ui/feed-pin-leave.spec.ts, feed-pin-live.spec.ts and feed-pin-hide.spec.ts (both projects) and the Feed unit tests; fix any regression in apps/client/src/pages/Feed.tsx

## Phase 6: Polish & Cross-Cutting

- [x] T010 Run lint, typecheck and the client unit tests with coverage for apps/client
- [x] T011 Visual QA (visual-qa skill): Snug and the feed suites, screenshots of the feed in light, dark and e-ink; write specs/098-fix-hide-jump/visual-qa/report.json with `pnpm gate qa-report --write`
- [x] T012 Converge (`/speckit-converge`), tick tasks, set the README status in specs/098-fix-hide-jump/README.md, update the project memory note
- [ ] T013 Push once, then `pnpm record:ui`, publish the recording, and publish an annotated before/after recording for Chris; comment the link on the PR and run `pnpm record:link`
- [ ] T014 Watch CI until "CI summary" passes; mark the PR ready

## Dependencies & Execution Order

- T001 → T002 → T003 → (T004, T005, T006) → (T007, T008) → T009 → T010–T014.
- US2 builds on US1's Feed.tsx wiring; US3 is a regression check after both.

## Parallel Opportunities

- T002 and T004 are separate test files and can be written together.

## Implementation Strategy

US1 is the MVP (the reported bug). US2 closes the same class of jump for Undo. US3 guards the earlier place-keeping.
