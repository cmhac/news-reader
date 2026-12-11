---

description: "Task list for spec 034 feed quick fixes"
---

# Tasks: Feed quick fixes

**Input**: Design documents from `/specs/034-feed-quick-fixes/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/ui.md, quickstart.md

**Tests**: Required by the constitution (VI): tests first, every fixed bug gets a regression test (spec FR-008).

**Organization**: Tasks are grouped by user story. Paths are relative to the repo root.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: US1 scroll bars, US2 empty pane, US3 source list

## Phase 1: Setup

- [X] T001 Confirm the install and hooks on branch `034-feed-quick-fixes` (`pnpm install`, `.git/hooks/pre-commit` and `pre-push` present) and run `pnpm gate feature-context`

## Phase 2: Foundational

None: the three stories touch separate code and need no shared change.

## Phase 3: User Story 1 - Scroll bars match the theme (Priority: P1) 🎯 MVP

**Goal**: Every scroll bar and track follows the display mode (spec FR-002 to FR-004, FR-007).

**Independent Test**: Computed `color-scheme` on `<html>` matches contracts/ui.md for each mode; newsletter frame CSS declares its scheme.

### Tests for User Story 1 (write first, see them fail)

- [X] T002 [P] [US1] Unit test that `apps/client/src/app.css` declares `color-scheme: light` on `:root`, `dark` for `:root[data-mode='dark']`, and `dark` for `:root:not([data-mode])` under `prefers-color-scheme: dark`, and no `overflow: hidden` or `scrollbar-width: none` added, in `apps/client/src/colorScheme.test.ts` (data-model.md Display mode)
- [X] T003 [P] [US1] Unit test that the frame CSS from `prepareNewsletter` declares `:root{color-scheme:dark}` in dark mode and `light` in light and e-ink, in `apps/client/src/feed/newsletterHtml.test.ts` (data-model.md Frame mode)
- [X] T004 [P] [US1] Playwright test in `apps/client/tests/ui/feed-quick-fixes.spec.ts`: computed `color-scheme` of `<html>` per row of contracts/ui.md (set `data-mode` through Settings or the stored mode; "match device" with `emulateMedia({ colorScheme })`), and it changes at once after switching mode without a reload

### Implementation for User Story 1

- [X] T005 [US1] Add the `color-scheme` rules to `apps/client/src/app.css` (research.md R1)
- [X] T006 [US1] Add `:root{color-scheme:…}` from the frame mode to the frame CSS in `apps/client/src/feed/newsletterHtml.ts` (research.md R2; one line, agreed with lane F)

**Checkpoint**: T002-T004 pass; dark mode feed shows a dark scroll bar track.

## Phase 4: User Story 2 - "Nothing selected" (Priority: P2)

**Goal**: Empty wide reading pane says "Nothing selected", centered (FR-001).

### Tests for User Story 2

- [X] T007 [P] [US2] Update the unit test in `apps/client/src/pages/Feed.test.tsx` to expect exactly "Nothing selected" and no "Newsletters open here" text
- [X] T008 [P] [US2] Playwright test in `apps/client/tests/ui/feed-quick-fixes.spec.ts`: at 1280×800 the text's box center is within 2 px of the pane's center both ways (SC-004); after opening a newsletter and going back it shows again; at phone width it is absent

### Implementation for User Story 2

- [X] T009 [US2] Change the text in `apps/client/src/pages/Feed.tsx` to "Nothing selected"
- [X] T010 [US2] Center `.nr-feed__aside-empty` in `apps/client/src/app.css` (research.md R4)

## Phase 5: User Story 3 - Source list shows only the reader's sources (Priority: P2)

**Goal**: "Show in feed" leaves hidden sources out except the chosen one (FR-005, FR-006).

### Tests for User Story 3

- [X] T011 [P] [US3] In `apps/client/src/pages/FeedHidden.test.tsx`, replace the "marks it in the source list" expectation with: the hidden outlet is not an option, no option says "hidden from your feed", All sources count excludes it; add a test that with `?source=demo-outlet-1` (hidden) the outlet is listed, selected and labeled "Outlet · hidden from your feed" (data-model.md Source count listing rule)
- [X] T012 [P] [US3] Playwright test in `apps/client/tests/ui/feed-quick-fixes.spec.ts`: hide an outlet in Sources, open "All sources ▾" on the feed, the outlet is not listed; show it again, it is listed

### Implementation for User Story 3

- [X] T013 [US3] Apply the listing rule in `apps/client/src/pages/SourceFilter.tsx` (data-model.md Source count; research.md R3)

## Phase 6: Polish & Cross-Cutting

- [X] T014 Run `pnpm --filter client lint typecheck test` and the changed Playwright suites; 100% changed-line coverage
- [X] T015 Visual QA with the `visual-qa` skill: `pnpm gate snug`, axe, screenshots of the feed (empty pane, source list, scroll bar) and a newsletter in light, dark and e-ink; write `specs/034-feed-quick-fixes/visual-qa/report.json` with `pnpm gate qa-report --write`
- [X] T016 `pnpm record:ui`, publish `.recordings/` as an artifact, comment the link on PR 70, `pnpm record:link`
- [X] T017 Push, watch CI with the `watch-ci` skill until CI summary passes; update issues #48, #62, #55; run `/speckit-converge`

## Dependencies & Execution Order

- T001 first. Stories are independent of each other; within a story tests come before implementation (T002-T004 → T005-T006; T007-T008 → T009-T010; T011-T012 → T013).
- T004, T008 and T012 share `feed-quick-fixes.spec.ts`: write them in one sitting.
- Polish (T014-T017) after all stories.

## Parallel Example

```text
T002, T003, T007, T011 (different unit test files) can be written together.
```

## Implementation Strategy

MVP is US1 (the scroll bar Chris called very disruptive). The whole feature is small enough to ship in one PR (70).
