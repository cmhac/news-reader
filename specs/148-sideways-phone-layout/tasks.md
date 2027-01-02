# Tasks: Compact layout for a phone held sideways

**Input**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md), [contracts/ui.md](contracts/ui.md)

**Tests**: required by the constitution (VI), written before the code they cover.

## Phase 1: Setup

- [X] T001 Merge main and add `apps/client/tests/support-sideways.ts`: a phone context with a matching screen, a turn helper and a check for anything cut off or too small

## Phase 2: Foundational

- [X] T002 Unit tests for telling a phone on its side (phone, tablet with a keyboard, upright phone with a keyboard, short computer window, small phone, fold) in `apps/client/src/shell/useWide.test.tsx`
- [X] T003 `isSideways`, `useSideways`, and `useWide` false sideways in `apps/client/src/shell/useWide.ts`; `nr-app--side` in `apps/client/src/shell/AppShell.tsx`; `apps/client/src/pages/SharedLetter.tsx` keeps the window's width alone (FR-001, FR-002, FR-014)

## Phase 3: User Story 1, read the feed sideways (P1)

**Goal**: the strip, the full-width feed, pictures beside text. **Independent test**: the feed at 832 x 384.

- [X] T004 [US1] Playwright tests in `apps/client/tests/ui/sideways.spec.ts`: strip and no sidebar or empty pane, feed width, picture beside text, two whole newsletter cards, topic bar at the bottom, item menu in two columns without scrolling, notice height, swipe, axe (FR-003 to FR-008, FR-012, FR-015, SC-001, SC-002)
- [X] T005 [US1] The strip, feed header, cards, sections, notices and card menu in `apps/client/src/shell/sideways.css`

## Phase 4: User Story 2, read a newsletter sideways (P1)

**Goal**: the newsletter takes the screen, controls in a side strip. **Independent test**: a sample newsletter at 832 x 384.

- [X] T006 [US2] Unit tests for the sender in the heading, the column and `full` in `apps/client/src/feed/newsletterHtml.test.ts` and `apps/client/src/pages/LetterSideways.test.tsx`
- [X] T007 [US2] Playwright tests in `apps/client/tests/ui/sideways-letter.spec.ts`: full height and width, sender, date and subject, column width, a wide design, menu, find, axe (FR-009 to FR-012, SC-003)
- [X] T008 [US2] The sender line and column in `apps/client/src/feed/newsletterHtml.ts`; `data-side` from `apps/client/src/pages/Letter.tsx`; the strip, menu and find bar in `apps/client/src/shell/sideways.css`

## Phase 5: User Story 3, keep the place (P1)

**Goal**: turning keeps the place, menus and typed text. **Independent test**: turn twice halfway through.

- [X] T009 [P] [US3] Unit tests in `apps/client/src/feed/letterAnchor.test.ts`, `apps/client/src/pages/useKeepRow.test.tsx`, `apps/client/src/pages/feedPlace.test.ts` and `apps/client/src/pages/LetterSideways.test.tsx` (scrolled and paged, never counts as reading)
- [X] T010 [US3] Playwright tests in `apps/client/tests/ui/sideways-turn.spec.ts`: newsletter, feed, back from a newsletter in the other position, search text, open menu, nothing marked read (FR-013, SC-004)
- [X] T011 [US3] `apps/client/src/feed/letterAnchor.ts` used by `apps/client/src/pages/Letter.tsx`
- [X] T012 [US3] `apps/client/src/pages/useKeepRow.ts` and `apps/client/src/pages/feedPlace.ts` used by `apps/client/src/pages/Feed.tsx` and `apps/client/src/trends/TrendList.tsx`

## Phase 6: User Story 4, the other pages (P2)

**Goal**: every page works beside the strip. **Independent test**: visit each at three sizes.

- [X] T013 [US4] Playwright tests in `apps/client/tests/ui/sideways-pages.spec.ts`: every main page at 667 x 375, 832 x 384 and 932 x 430 with nothing cut off, Back on the title's line, a newsletter from a collection, keyboard, the front page, sign-in, setup, Privacy and a shared newsletter, largest text size, axe (FR-004, FR-015, SC-006)
- [X] T014 [US4] Page rules in `apps/client/src/shell/sideways.css`

## Phase 7: User Story 5, E-reader (P3)

**Goal**: one row of controls, whole items only. **Independent test**: turn through the feed in E-reader.

- [X] T015 [US5] Tests in `apps/client/src/pages/FeedPaged.test.tsx` and `apps/client/tests/ui/sideways-ereader.spec.ts`: one row, page number for screen readers, no card cut off, at least one article on a trend card (FR-016)
- [X] T016 [US5] `apps/client/src/ereader/PageBar.tsx` holds the topic bar, `apps/client/src/pages/Feed.tsx` passes it, trend card rule in `apps/client/src/shell/sideways.css`

## Phase 8: Polish

- [ ] T017 A sideways option for recordings and its flow in `tooling/src/recording-scripts.ts` with tests
- [X] T018 Visual QA of every changed page in light, dark and E-reader; report in `specs/148-sideways-phone-layout/visual-qa/` (FR-017)
- [X] T019 Existing Playwright and Snug runs pass unchanged (SC-005), and `pnpm gate ui-copy` finds no changed words (FR-018)
- [X] T020 Update `specs/148-sideways-phone-layout/README.md`, `design/README.md` if anything differs, CLAUDE.md's layout note, and project memory
- [X] T021 Converge, record the changed flows, push, watch CI, post the recording link, mark ready

## Dependencies

T001 to T003 first. US1 before US2 (same stylesheet). US3 needs US2. US4 and US5 need US1. Polish last.

Parallel: T009's test files; otherwise one stylesheet and two pages are shared, so work is in order.

## Implementation strategy

US1 and US2 together are the smallest useful version. All five ship in one pull request.
