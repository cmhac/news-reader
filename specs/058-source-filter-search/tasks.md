---

description: "Task list for spec 058: search the feed's source filter"
---

# Tasks: Search the feed's source filter

**Input**: Design documents from `/specs/058-source-filter-search/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/source-filter-search.md, quickstart.md

**Tests**: Required by the constitution (principle VI): tests are written before the code they cover.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (US1, US2, US3)

## Phase 1: Setup

- [ ] T001 Confirm `pnpm install` and the Lefthook hooks are in place, and `.specify/feature.json` points at `specs/058-source-filter-search`

## Phase 2: Foundational

- [ ] T002 [P] Write unit tests for `onComputer(kind, touch)` (phone shell false; desktop shell true even with touch; browser true unless touch-only) in apps/client/src/native/onComputer.test.ts (research R2)
- [ ] T003 Implement `onComputer` in apps/client/src/native/onComputer.ts and make `showsPreviewLinks` in apps/client/src/senders/gmailMessageLink.ts call it (behaviour unchanged; its tests in apps/client/src/senders/gmailMessageLink.test.ts still pass)

## Phase 3: User Story 1 - Find one source by typing part of its name (P1) 🎯 MVP

**Goal**: A search box on the heading row narrows the options by name; choosing a result works as before.

**Independent Test**: Open the panel with many sources, type "cook", see only matches with "All sources" first, choose one.

- [ ] T004 [US1] Component tests in apps/client/src/pages/SourceFilter.test.tsx: searchbox "Search sources" present and empty; typing narrows options to names containing the text (any case, trimmed), keeps order and "All sources" first; matched text in `<strong>`; choosing a narrowed option calls `onChoose` with its filter; clear button appears only with text, clears and refocuses; status line "N sources match “text”" / "1 source matches"; remounting starts empty (data-model.md Search text, Visible options, Match count)
- [ ] T005 [US1] Implement the search state, filtering with `searchText`/`splitMatch` from apps/client/src/senders/search.ts, the box (reusing `.nr-senders__search*` classes), the clear button and the status line in apps/client/src/pages/SourceFilter.tsx (contracts/source-filter-search.md)
- [ ] T006 [P] [US1] Heading row layout in new apps/client/src/pages/sourceFilter.css: label and box on one row, box `flex: 1 1 12rem; max-width: 15rem`, wraps under the label when narrow; no sideways scroll (research R6)

## Phase 4: User Story 2 - No match, and getting back (P2)

**Goal**: An empty result says so and offers a way back.

**Independent Test**: Type text that matches nothing; see the message and "All sources"; use "Clear search".

- [ ] T007 [US2] Component tests in apps/client/src/pages/SourceFilter.test.tsx: no match shows "No sources match “text”" and a "Clear search" button inside the status region, "All sources" still listed; the button restores the full list; whitespace-only text counts as no search; hidden sources are never matched (clarify Q2 A)
- [ ] T008 [US2] Implement the no-match message and its "Clear search" button in apps/client/src/pages/SourceFilter.tsx

## Phase 5: User Story 3 - Keyboard and screen reader (P2)

**Goal**: Focus and Escape follow the clarify answers; axe stays clean.

**Independent Test**: Keyboard only at 1280 px; touch emulation at 390 px.

- [ ] T009 [US3] Component tests in apps/client/src/pages/SourceFilter.test.tsx: on a computer the input has focus on open; on a phone (touch-only or phone shell) the selected option does; Escape with text clears it, keeps focus and does not call `onClose`; Escape with the box empty calls `onClose`
- [ ] T010 [US3] Implement the focus rule with `onComputer()` and the Escape handling (stop propagation only when clearing) in apps/client/src/pages/SourceFilter.tsx (research R3, R4)
- [ ] T011 [P] [US3] Playwright suite apps/client/tests/ui/source-filter-search.spec.ts: box on the heading row at 1280 and 390 px, below the heading at 320 px with no sideways scroll; typing narrows; no-match + Clear search; focus in the box with a mouse, not with touch (`hasTouch`); Escape clears then closes; axe clean with empty, narrowed and no-match states

## Phase 6: Polish & Cross-Cutting

- [ ] T012 Add a scripted recording clip for the search (open Sources, type, clear, no match) in tooling/src/recording-scripts.ts
- [ ] T013 Run `pnpm gate snug`, the visual-qa skill in light, dark and e-ink at 390, 320 and 1280 px; fix findings with regression tests; write `specs/058-source-filter-search/visual-qa/report.json` with `pnpm gate qa-report --write`
- [ ] T014 `pnpm record:ui`, publish the recording artifact, comment the link on PR 110, `pnpm record:link`
- [ ] T015 Bookkeeping: tick tasks, set the spec README status, update the project memory note

## Dependencies & Execution Order

- Phase 2 (T002-T003) before US3's focus work (T010); US1 does not depend on it.
- US1 (T004-T006) first; US2 (T007-T008) and US3 (T009-T011) build on US1's component.
- Tests come before their code in each story (T004 → T005, T007 → T008, T009 → T010).
- Polish after all stories.

## Parallel Example

- T002 with T004 (different files); T006 with T005; T011 with T010 once T005 lands.

## Implementation Strategy

MVP = US1 (search narrows and choosing works). Then US2 and US3 in the same pull request, then polish, converge, record, push once.
