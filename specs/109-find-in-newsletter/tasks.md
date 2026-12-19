---
description: "Task list for find in a newsletter"
---

# Tasks: Find in a newsletter

**Input**: Design documents from `/specs/109-find-in-newsletter/`
**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/ui.md, quickstart.md, approved mockups in design/

**Tests**: required (constitution VI): every task that adds code is preceded by its failing test; 100% on changed lines.

**Format**: `[ID] [P?] [Story] Description with file path`. [P] = different files, no dependency on an unfinished task.

## Phase 1: Setup

- [x] T001 Run `pnpm gate feature-context` and confirm the feature folder is `specs/109-find-in-newsletter`; confirm `corepack enable && pnpm install` is done and Lefthook hooks are installed

## Phase 2: Foundational (blocks every story)

**Purpose**: the pure matcher and the bar component that all stories use.

- [x] T002 [P] Write failing tests in `apps/client/src/feed/findInLetter.test.ts` (jsdom documents): case-insensitive count; a word split by formatting (`news<b>letter</b>`) counts once; hidden text (`display:none`, `script`, `style`) and attributes are not searched; whitespace runs and non-breaking spaces match a single typed space; empty or all-space query gives 0 and no marks; `markMatches` wraps pieces in `mark.nr-find` sharing a match index; `setCurrent` moves `nr-find--current`; `clearMarks` restores the original text (HTML equal after `normalize()`); `pageOfMark` for the paged layout (research.md D2, D4; contracts/ui.md "Frame marks")
- [x] T003 [P] Write failing tests in `packages/ui/src/components/FindBar/FindBar.test.tsx`: names and roles per `contracts/ui.md` (role=search, "Find" box, "Previous match", "Next match", "Close find"), count text and `aria-live`, arrows disabled with no matches, Enter and Shift+Enter call next and previous, Escape calls close
- [x] T004 Implement `apps/client/src/feed/findInLetter.ts` (`findMatches`, `markMatches`, `setCurrent`, `clearMarks`, `pageOfMark`) so T002 passes
- [x] T005 Implement `packages/ui/src/components/FindBar/FindBar.tsx` and `FindBar.css` (tokens only, 44 px targets, fits 320 px) and export it from `packages/ui/src/index.ts` so T003 passes
- [x] T006 [P] Write failing tests in `packages/ui/src/components/LetterFrame/LetterFrame.test.tsx` that a `find` node renders directly under the bar and above notices; implement the `find` slot in `LetterFrame.tsx` and `LetterFrame.css`
- [x] T007 [P] Write failing tests in `apps/client/src/feed/newsletterHtml.test.ts` that the frame stylesheet carries `mark.nr-find` and `.nr-find--current` rules for each mode (light tint plus outline, dark tint plus outline, e-ink underline and inverse); implement them in `apps/client/src/feed/newsletterHtml.ts` (research.md D8)

## Phase 3: User Story 1 - Find a word in the newsletter I am reading (P1)

**Goal**: ⋯ › Find opens the bar; typing highlights matches with a count; next and previous step and scroll.

**Independent test**: open a newsletter, ⋯ › Find, type a word, see "1 of N", step with Enter and Shift+Enter, "No matches" for an absent word.

- [x] T008 [P] [US1] Write failing tests in `apps/client/src/feed/useFindInLetter.test.tsx`: open sets focus request, typing sets query and index 1, next and previous wrap, no matches gives index 0 and total 0, reset on newsletter change (data-model.md `Search`)
- [x] T009 [US1] Implement `apps/client/src/feed/useFindInLetter.ts` (state per `data-model.md`; applies marks to the frame document; scrolls the current match to the middle) so T008 passes
- [x] T010 [US1] Write failing tests in `apps/client/src/pages/Letter.test.tsx`: "Find" is the first ⋯ item only when the letter has loaded; choosing it shows the bar with the box focused; typing marks matches in the frame; Enter and the arrows step; "No matches" state; the frame's `sandbox` value is unchanged (no scripts, FR-010) and `Letter` makes no extra network request (FR-017)
- [x] T011 [US1] Wire "Find" into `moreItems` and render `FindBar` through the `find` slot in `apps/client/src/pages/Letter.tsx` so T010 passes
- [x] T012 [US1] Add Playwright `apps/client/tests/ui/find.spec.ts` for phone and desktop in light mode: open, count equals the true number of occurrences in the sample letter, step and wrap, no matches, matches inside the frame scrolled into view

## Phase 4: User Story 2 - Close the bar and keep reading (P1)

**Goal**: Close or Escape removes marks and the bar without moving the scroll position; reopening starts empty; leaving the newsletter drops the search.

**Independent test**: search, close, confirm no marks and an unchanged scroll position.

- [x] T013 [US2] Write failing tests in `apps/client/src/pages/Letter.test.tsx`: Close and Escape remove marks and the bar, scroll position unchanged, focus returns to the ⋯ button, reopening shows an empty box, switching newsletters clears the search
- [x] T014 [US2] Implement close, focus return and reset in `useFindInLetter.ts` and `Letter.tsx` so T013 passes
- [x] T015 [US2] Extend `apps/client/tests/ui/find.spec.ts`: close clears highlights and keeps `scrollTop`

## Phase 5: User Story 3 - Ctrl/Cmd+F on a computer (P2)

**Goal**: the shortcut opens or refocuses the app's bar while a newsletter is open, and leaves the browser's find alone elsewhere.

**Independent test**: on desktop with a newsletter open, Ctrl/Cmd+F shows the app's bar and the default is prevented; on the feed it is not.

- [x] T016 [US3] Write failing tests in `apps/client/src/pages/Letter.test.tsx`: Ctrl+F and Cmd+F open the bar and call `preventDefault` (from the page and from inside the frame document); an open bar refocuses and selects its text; after the letter unmounts the listener is gone (default not prevented); phone layout does not bind the shortcut
- [x] T017 [US3] Implement the shortcut in `Letter.tsx` (document listener plus the frame document's listener added from outside) so T016 passes
- [x] T018 [US3] Extend `apps/client/tests/ui/find.spec.ts`: keyboard shortcut on desktop; on the feed the app does not intercept

## Phase 6: User Story 4 - Works with modes, text size and e-reader pages (P2)

**Goal**: readable highlights in light, dark and e-ink; search survives text size and mode changes; paged mode turns to the match.

**Independent test**: run the same search in each mode and at Small and Extra large; change text size with the bar open.

- [x] T019 [US4] Write failing tests in `apps/client/src/pages/Letter.test.tsx` and `apps/client/src/pages/LetterPaged.test.tsx`: a frame rebuild (text size, mode) with the bar open re-applies marks with the same query and current index; stepping to a match on another page calls `setPage` with `pageOfMark`; `relayout` runs after marking
- [x] T020 [US4] Implement re-apply on the frame's `onLoad` and the paged turn in `Letter.tsx` and `useFindInLetter.ts` so T019 passes
- [x] T021 [US4] Extend `apps/client/tests/ui/find.spec.ts`: three modes, Small and Extra large, phone at 320 px wide (bar fits, no sideways scroll), axe clean with the bar open, current match differs from other matches without relying on color

## Phase 7: Polish and cross-cutting

- [x] T022 [P] Performance check in `apps/client/src/feed/findInLetter.test.ts`: 500 matches mark and count without a slow search (SC-002; 1 s bound in jsdom on CI, 200 ms is the phone goal)
- [x] T023 [P] Run `/visual-qa` for every changed screen (phone and desktop, light, dark, e-ink, Small and Extra large), fix findings with regression tests, then write `specs/109-find-in-newsletter/visual-qa/report.json` with `pnpm gate qa-report --write` (save and restore the findings it wipes)
- [ ] T024 Run `pnpm record:ui` after the last frontend commit, publish `.recordings/` with `publish_files`, comment the artifact link on the pull request through the REST API, run `pnpm record:link <artifact link>`
- [x] T025 Run `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm check:tooling`, `pnpm gate snug`, `pnpm gate spec-check`; run `/speckit-converge` and implement its tasks before the single push
- [ ] T026 Final bookkeeping before the push: tick finished tasks here, update the spec README status, update project memory `find-in-newsletter-feature.md`, update the Notion card

## Dependencies

- Phase 2 (T002-T007) blocks all stories. T004 follows T002, T005 follows T003, T006 and T007 are independent of each other.
- US1 (T008-T012) needs Phase 2. US2 needs US1. US3 and US4 need US1; US3 and US4 are independent of each other.
- Polish (T022-T026) after all stories.

## Parallel examples

- T002, T003, T006, T007 can be written together (different files).
- After US1: US3 (T016-T018) and US4 (T019-T021) can proceed in parallel.

## Implementation strategy

MVP = Phase 2 plus US1 plus US2 (find, step, close). Then US3 (shortcut) and US4 (modes, sizes, paged). Visual QA and the recording after the last UI change.
