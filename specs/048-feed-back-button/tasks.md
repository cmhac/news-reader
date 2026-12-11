---
description: "Task list for spec 048, back button on a single-source feed"
---

# Tasks: Back button on a single-source feed

**Input**: Design documents from `/specs/048-feed-back-button/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/ui.md, quickstart.md

**Tests**: Required by the constitution (VI): tests are written before the code they cover.

**Organization**: Tasks are grouped by user story.

## Format: `[ID] [P?] [Story] Description`

## Phase 1: Setup

- [x] T001 Export `ChevronLeft` from the package index in packages/ui/src/index.ts (research R3)

## Phase 2: Foundational

None: the feature reuses the existing feed filter (data-model.md) and `choose()` in apps/client/src/pages/Feed.tsx.

## Phase 3: User Story 1 - One tap back to the full feed (Priority: P1) 🎯 MVP

**Goal**: A chevron left of the source name on a single-source feed returns to the full feed.

**Independent Test**: Open `/feed?source=…`, click the chevron, see heading "Feed" and "All sources ▾".

### Tests for User Story 1 (write first, see them fail)

- [x] T002 [US1] Unit tests in apps/client/src/pages/Feed.test.tsx: no "Back to all sources" button on `/feed`; the button is present on `?source=` and on `?sender=`, placed before the level-1 heading in the header; clicking it navigates to `/feed` and shows the "Feed" heading and "All sources ▾"; it closes an open source list; it works from the filtered empty state; on a source hidden from the feed it still returns to `/feed`; browser back afterwards returns to the filtered URL (clarification A; checked in the Playwright test T003, where real browser history exists)
- [x] T003 [P] [US1] Playwright test in apps/client/tests/ui/feed-back-button.spec.ts: at 320, 390 and 1280 px the chevron's box is left of the heading and vertically centered on the whole title (between its lines when it wraps), at least 44x44, not overlapping the heading or "Sources ▾"; a long source name wraps without overlap or sideways overflow; clicking returns to `/feed` with no chevron

### Implementation for User Story 1

- [x] T004 [US1] Add the title group and `nr-feed__back` button (ChevronLeft, `aria-label="Back to all sources"`, `onClick={() => choose({ kind: 'all' })}`, only when `filter.kind !== 'all'`) in apps/client/src/pages/Feed.tsx per contracts/ui.md
- [x] T005 [US1] Style `.nr-feed__titlegroup` and `.nr-feed__back` (44 px target, ink, transparent, centered on the whole title per research R4; source menu keeps one line) in apps/client/src/app.css

**Checkpoint**: US1 works and its tests pass.

## Phase 4: User Story 2 - Keyboard and screen reader users (Priority: P2)

**Goal**: The chevron is reachable, named and shows the ink focus ring.

**Independent Test**: Tab to the chevron, see the ring, press Enter, get the full feed.

### Tests for User Story 2

- [x] T006 [US2] Extend apps/client/tests/ui/feed-back-button.spec.ts: keyboard Tab reaches the chevron, its `:focus-visible` outline is the ink color at `--nr-focus-width`, Enter returns to `/feed`; axe has no violations on the filtered feed in light, dark and e-ink

### Implementation for User Story 2

- [x] T007a [US1] Tests first: rename the menu button to "Sources ▾" in every test that names it (apps/client/src/pages/*.test.tsx, apps/client/tests/ui/*.spec.ts), then make the label constant in apps/client/src/pages/Feed.tsx (FR-008)
- [x] T007 [US2] Add the `.nr-feed__back:focus-visible` ink outline in apps/client/src/app.css (contracts/ui.md, Focus row)

## Phase 5: Polish & Cross-Cutting

- [x] T008 Run `pnpm gate snug` and the Playwright UI suites (light, dark, e-ink); fix any finding with a regression test in apps/client/tests/ui/
- [x] T009 Visual QA with the visual-qa skill against the mockups in specs/048-feed-back-button/design/png; write specs/048-feed-back-button/visual-qa/report.json with `pnpm gate qa-report --write`
- [x] T010 Run `/speckit-converge` and implement every convergence task before the push
- [x] T011 Bookkeeping in the same commit: tick tasks here, update specs/048-feed-back-button/README.md status, project memory note
- [x] T012 Record with `pnpm record:ui`, publish `.recordings/` as an artifact, comment the link on PR 88, `pnpm record:link`
- [ ] T013 Push once, watch CI summary until it finishes, fix failures; mark PR 88 ready

## Dependencies & Execution Order

- T001 before T004.
- T002 and T003 (tests) before T004 and T005; T006 before T007.
- US2 builds on US1's button (same element), so US1 first.
- Polish after both stories; T010 and T011 before T012's final recording and T013's push.

### Parallel Opportunities

- T002 (unit) and T003 (Playwright) touch different files and can be written in parallel.

## Implementation Strategy

MVP is User Story 1 (T001 to T005). US2 adds the focus ring and accessibility checks. Ship both in one pull request.
