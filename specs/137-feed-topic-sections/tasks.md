# Tasks: Topic sections in the feed

**Input**: Design documents from `/specs/137-feed-topic-sections/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/feed-layout.md, quickstart.md

**Tests**: Required (constitution VI). Write each test before the code it covers and see it fail.

Paths are under `apps/client/` unless they start at the repository root.

## Phase 1: Setup

- [x] T001 Change principle VIII in `.specify/memory/constitution.md` to the wording of FR-022 (version 4.5.0) and describe the sections in `CLAUDE.md`

## Phase 2: Foundational

- [ ] T002 [P] Test and write `src/sections/layout.ts`: `Layout.latest`, `Layout.sections` and `Layout.more` by the rules in data-model.md, and the order of FR-007 (FR-002 to FR-008, FR-021)
- [ ] T003 [P] Test and write `src/sections/groups.ts`: `Group.rows`, `Group.rest` and `Group.days` in data-model.md, one lead for each group, and where items go that arrive or change later (research.md R6; FR-008, FR-009, FR-020)
- [ ] T004 Load a whole day in `src/feed/useFeed.ts` for the main feed, add rows older than the pages, and keep the main feed in `src/feed/feedMemory.ts` while another screen is open, with `src/feed/useFeed.test.tsx` (research.md R2, R3, R5)
- [ ] T005 [P] Add newsletter section weights to `src/data/topicsApi.ts`, `src/data/demoApi.ts` and `tests/support-supabase.ts`, with tests (research.md R4)
- [ ] T006 Count openings in `src/topics/topicBarStore.ts` and say when topics can't load, and drop what only the filtering bar needed from `src/topics/composeBar.ts` and `src/topics/useTopicBar.ts`, with tests (FR-013, FR-020)
- [ ] T007 Test and write `src/sections/useFeedLayout.ts`: when the layout is worked out, the 7-day look-back, a change of outlets, topics that can't load (FR-006, FR-020)

## Phase 3: User Story 1 - Read the feed by topic (P1)

**Goal**: The grouped feed on phones and computers.

**Independent Test**: Open the sample feed and compare it with the spec's table.

- [ ] T008 [US1] Draw the groups in `src/pages/Feed.tsx` with `src/sections/sections.css`: headings, space, lead images, "N more in Topic", day headings in Earlier, with `src/pages/FeedSections.test.tsx` (FR-001, FR-009, FR-010, FR-017)
- [ ] T009 [US1] Open a topic's own feed from its heading, hide the bar there, and return to the same place in `src/pages/Feed.tsx` (FR-018)
- [ ] T010 [US1] Update the tests in `src/pages/` and `tests/ui/` that expect one long list to the new order, without dropping what they check

## Phase 4: User Story 2 - Followed topics stay near the top (P1)

**Goal**: Every followed topic with something from the past week has a section.

**Independent Test**: The three topics in the spec's independent test, in `tests/ui/feed-sections.spec.ts`.

- [ ] T011 [US2] Cover followed topics with many, one and only older stories in `tests/ui/feed-sections.spec.ts` (FR-006, FR-007)

## Phase 5: User Story 3 - See unread newsletters at once and in context (P1)

**Goal**: One line in the list and one card in the topic.

**Independent Test**: Read one newsletter and check both places.

- [ ] T012 [US3] Test and write `src/sections/NewsletterLine.tsx` with swipe, menu and spoken kind and read state (FR-011, FR-012)
- [ ] T013 [US3] Keep the reader's place when a line leaves or joins in `src/pages/Feed.tsx` and `src/pages/feedPlace.ts`, with tests (FR-012)

## Phase 6: User Story 4 - The topic bar follows along (P1)

**Goal**: The bar marks the section being read and jumps.

**Independent Test**: Scroll through in `tests/ui/feed-sections.spec.ts`, then tap tabs.

- [ ] T014 [US4] Test and write `src/sections/useSectionSpy.ts` (FR-014)
- [ ] T015 [US4] Change `src/topics/TopicBar.tsx` and `src/topics/topics.css` to sections, with `src/topics/TopicBar.test.tsx` (FR-013, FR-015, FR-017)
- [ ] T016 [US4] Scroll the header away and keep the bar at the top on computers in `src/pages/Feed.tsx` and `src/sections/sections.css` (FR-016)
- [ ] T017 [US4] Turn to a section's page in `src/ereader/useFeedPager.ts`, with `src/ereader/useFeedPager.test.tsx` and `tests/ui/ereader-pages.spec.ts` (FR-019)

## Phase 7: User Story 5 - Nothing moves while reading (P2)

**Goal**: Arrivals never move a section.

**Independent Test**: Let a story arrive while scrolled to the third section.

- [ ] T018 [US5] Cover an arrival, a refresh, a visit to another screen and 30 minutes away in `src/pages/FeedSections.test.tsx` and `tests/ui/feed-sections.spec.ts` (FR-020)

## Phase 8: Polish

- [ ] T019 Move a Wrong topic fix to the right section at once in `src/pages/Feed.tsx`, with a test (spec Edge Cases)
- [ ] T020 Run the whole client suite, Snug and Playwright, and compare every screen with `design/` in light, dark and E-reader
- [ ] T021 Write the copy review, the visual QA report and the README status, and record the flow in `tooling/src/recording-scripts.ts`
- [ ] T022 Measure how long the feed takes to open with 30 and 150 rows, and write it in research.md R2 (SC-005)

## Dependencies

T002 and T003 before T007 and T008. T004 and T006 before T007. T008 before every later story. Stories 2 to 5 can then be done in any order. T017 needs T015.

**Parallel**: T002, T003 and T005 touch different files.

## Strategy

Story 1 alone is a working feed. The pull request holds all five, because the bar no longer filters once the feed is grouped.
