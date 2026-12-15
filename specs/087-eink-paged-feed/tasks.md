# Tasks: E-reader mode: page turns and e-reader detection

**Input**: Design documents from `/specs/087-eink-paged-feed/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/ui.md, quickstart.md

**Tests**: Required by the constitution (principle VI): tests before code in every story.

## Format: `[ID] [P?] [Story] Description`

## Phase 1: Setup

- [ ] T001 Create the `apps/client/src/ereader/` folder for this feature's modules (plan.md Project Structure)

## Phase 2: Foundational (blocks every story)

- [ ] T002 [P] Write tests for `isReaderPaging(search, theme)` (true only for effective mode `eink`) and `useReaderPaging()` in apps/client/src/ereader/useReaderPaging.test.tsx
- [ ] T003 [P] Write tests for `turnFromKey`, `turnFromTap` (edge zone min(15%, 64 px), keyboard clicks ignored) and `turnFromSwipe` (48 px, mostly horizontal) in apps/client/src/ereader/turnGestures.test.ts (research R5)
- [ ] T004 [P] Write tests for `PageBar` (labels, disabled states, live page text, "Back to feed" label) in apps/client/src/ereader/PageBar.test.tsx (contracts/ui.md)
- [ ] T005 Implement apps/client/src/ereader/useReaderPaging.ts, apps/client/src/ereader/turnGestures.ts and apps/client/src/ereader/PageBar.tsx to pass T002–T004
- [ ] T006 Add `.nr-pagebar` styles (2 px top line in E-reader, three-column bar, no transitions) in apps/client/src/app.css

## Phase 3: User Story 1 — Turn pages in the feed (P1) 🎯 MVP

**Goal**: in E-reader the feed shows whole rows per page with Newer · Page N · Older.

**Independent Test**: `/feed?demo=reader&mode=eink`: forward and back through 3 pages by tap, key and button; no item cut, none skipped or repeated.

- [ ] T007 [P] [US1] Write tests for `useFeedPager` (measures fitting blocks, min 1, next/prev stack, load more at end, reset key, re-measure on resize keeping the first block, a measured page keeps its own set of rows when an item on it is hidden or turns read until the reader turns a page) in apps/client/src/ereader/useFeedPager.test.tsx
- [ ] T008 [P] [US1] Write Playwright tests in apps/client/tests/ui/ereader-pages.spec.ts: feed page 1 has only whole rows above the bar; Older/PageDown/right-edge tap go to page 2 starting after page 1's last row; Newer returns; the last page shows "That is everything." with Older disabled; a middle tap opens the item; Light still scrolls with no page bar; filter change resets to page 1
- [ ] T009 [US1] Implement apps/client/src/ereader/useFeedPager.ts to pass T007 (research R4)
- [ ] T010 [US1] Render the feed as blocks with keys in apps/client/src/pages/Feed.tsx. In E-reader: only the pager's blocks, no SwipeRow, no sentinel or "Show older items", banners on page 1 only, edge-tap/swipe/key handlers, PageBar under the list, pull-to-refresh on page 1 only, focus first item after a key turn, reset on filter change and on new items added at the top (FR-004–FR-008)
- [ ] T011 [US1] Update existing unit and UI tests that assumed the e-ink feed scrolls (apps/client/src/pages/*.test.tsx, apps/client/tests/ui/*.spec.ts), keeping each test's intent

## Phase 4: User Story 4 — Turn the pages of a newsletter (P1)

**Goal**: in E-reader an open newsletter is laid out in pages with smart breaks and Previous · Page k of N · Next.

**Independent Test**: open a long demo newsletter in E-reader, turn all pages forward and back, and check no text line is cut at a page edge; Next on the last page returns to the feed page.

- [ ] T012 [P] [US4] Write tests for `prepareNewsletter(..., { paged: true })` in apps/client/src/feed/newsletterHtml.test.ts: paged CSS is present (columns, orphans/widows, break rules, image max-height) and absent when not paged; empty spacer elements lose fixed heights
- [ ] T013 [P] [US4] Write tests for apps/client/src/ereader/letterPages.test.ts: `layOutPages(doc)` sets `break-inside:auto` on avoid-blocks taller than half a page, counts pages from the last content edge (no trailing blank page), and `showPage(doc, k)` sets scrollLeft = k × width
- [ ] T014 [P] [US4] Add Playwright tests to apps/client/tests/ui/ereader-pages.spec.ts: newsletter shows "Page 1 of N" with no scroll bar; every text line box lies inside one page; Next/Previous/edge taps/keys turn pages; Next on the last page reads "Back to feed" and returns to the same feed page; Light still scrolls; no picture wider than the page
- [ ] T015 [US4] Add the `paged` option (CSS from research R3, spacer collapse) to apps/client/src/feed/newsletterHtml.ts
- [ ] T016 [US4] Implement apps/client/src/ereader/letterPages.ts (layout pass, page count, showPage, frame gesture wiring) to pass T013
- [ ] T017 [US4] Wire paging into apps/client/src/pages/Letter.tsx: paged prepare option, `allow-same-origin` (never `allow-scripts`) in E-reader, run the layout pass on load and frame resize, PageBar under the frame, gestures and keys on the frame's document and the section, keep the page while open (FR-015–FR-018)

## Phase 5: User Story 3 — E-ink becomes E-reader (P2)

**Goal**: Settings shows E-reader with the new description; a saved `eink` reads as E-reader.

**Independent Test**: Settings › Display lists E-reader, no E-ink; `?mode=eink` turns pages.

- [ ] T018 [P] [US3] Update tests in apps/client/src/pages/settings/Settings.test.tsx for the E-reader title, the description and the save-failed message
- [ ] T019 [US3] Rename E-ink to E-reader with the description from contracts/ui.md in apps/client/src/pages/settings/SettingsDisplay.tsx

## Phase 6: User Story 2 — Switch on an e-reader's first start (P2)

**Goal**: once per device, a recognised e-reader switches to E-reader with Undo.

**Independent Test**: `/feed?demo=reader&ereader=1` in a fresh profile shows the bar; Undo restores; a reload shows no bar; `ereader=0` changes nothing.

- [ ] T020 [P] [US2] Write tests for apps/client/src/ereader/detect.test.ts: `isEreaderModel` matches the KOReader models in research R1 (e.g. `Poke5P`, `NoteAir3C`, `tolino epos 3`) and not phone models (`Pixel 8`, `SM-S918B`, `K`); `modelFromUserAgent` reads the WebView model; `detectEreader` uses high-entropy model, then the user agent, then `(update: slow)`, and honours `?ereader=1|0`
- [ ] T021 [P] [US2] Write tests for the `nr.ereader` record (data-model.md Device storage `nr.ereader`: absent/on/done and its transitions) in apps/client/src/ereader/record.test.ts
- [ ] T022 [P] [US2] Extend apps/client/src/settings/useDisplayMode.test.tsx: `on` makes the theme `eink` over the account's theme; `settled`; `switchToEreader()` sets `on` only when absent and not already eink (else `done`); `undoEreader()` and `choose()` set `done`
- [ ] T023 [P] [US2] Extend apps/client/src/settings/prePaint.test.ts: the pre-paint script applies `eink` when `nr.ereader` is `on`
- [ ] T024 [P] [US2] Write tests for apps/client/src/ereader/EreaderSwitch.test.tsx: waits for settled, switches and shows the bar text from contracts/ui.md, Undo restores, the bar hides after 8 s, never shows twice
- [ ] T025 [US2] Implement apps/client/src/ereader/detect.ts and apps/client/src/ereader/record.ts (data-model.md Device storage `nr.ereader`)
- [ ] T026 [US2] Add the device override, `settled`, `switchToEreader` and `undoEreader` to apps/client/src/settings/useDisplayMode.ts, and honour `nr.ereader` in apps/client/index.html's pre-paint script
- [ ] T027 [US2] Implement apps/client/src/ereader/EreaderSwitch.tsx and mount it in apps/client/src/pages/Feed.tsx (after setup, since the feed opens only after the onboarding gate)
- [ ] T028 [US2] Add a Playwright test to apps/client/tests/ui/ereader-pages.spec.ts for the switch bar and Undo with `?ereader=1`

## Phase 7: Polish & Cross-Cutting

- [ ] T029 [P] Update the visual-qa skill note that e-ink mode is E-reader and turns pages in .claude/skills/visual-qa/SKILL.md (FR-014)
- [ ] T030 Run `pnpm lint`, `pnpm typecheck`, client unit tests with coverage, and the Playwright UI suites; fix failures
- [ ] T031 Run the visual-qa skill (Snug, axe, screenshots in light, dark and e-ink of the feed, newsletter and settings), fix findings with regression tests, and write specs/087-eink-paged-feed/visual-qa/report.json
- [ ] T032 Compare the built screens with the mockups. Update the Design artifact and specs/087-eink-paged-feed/design/ PNGs where they differ
- [ ] T033 Run /speckit-converge and implement its tasks. Tick tasks, update README status and the memory note, `pnpm record:ui`, publish the recording, comment on PR 164, `pnpm record:link`

## Dependencies

- Setup → Foundational (T002–T006) → US1, US4, US3, US2 (each needs only Foundational).
- US1 and US4 are both P1 and independent. US2 needs the paging of US1 only for its "feed shows page 1" check. US3 is independent.
- Polish after all stories.

## Parallel examples

- Foundational: T002, T003 and T004 together.
- US1: T007 and T008 together; US4: T012, T013 and T014 together; US2: T020–T024 together.

## Implementation strategy

MVP is US1, the feed pages (the main Boox fix). Then US4 (newsletters), US3 (rename) and US2 (switch). One push after converge (CLAUDE.md step 4–5).
