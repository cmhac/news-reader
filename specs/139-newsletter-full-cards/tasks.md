# Tasks: Newsletters and articles apart

**Input**: [spec.md](spec.md), [plan.md](plan.md), [research.md](research.md), [data-model.md](data-model.md), [contracts/feed-views.md](contracts/feed-views.md)

**Tests**: Required before the code they cover (constitution VI).

## Phase 1: Setup

- [x] T001 Write the new text with the `ui-copy` skill and keep the "New text" table in specs/139-newsletter-full-cards/design/README.md in step

## Phase 2: Foundational

- [x] T002 Test then add the newsletters-only filter, its address and key, and leave newsletters out of the main feed's and topics' pages in apps/client/src/data/feedApi.ts and apps/client/src/data/demoApi.ts (FR-001, FR-009)
- [x] T003 Test then load newsletters beside articles, keep both through checks, paging, hiding, leaving and the kept feed, and say whether the feed is split in apps/client/src/feed/useFeed.ts and apps/client/src/feed/feedMemory.ts (FR-006, FR-008, FR-014)
- [x] T004 [P] Add the newspaper icon in packages/ui/src/components/icons.tsx with its test and snapshot page

## Phase 3: User Story 1, tell newsletters and articles apart (P1)

**Goal**: Two headed parts. **Independent test**: every newsletter is above the Articles heading, every article below it.

- [x] T005 [US1] Test then work out sections from articles only in apps/client/src/sections/layout.ts and apps/client/src/sections/useFeedLayout.ts, and remove apps/client/src/sections/letterTopics.ts and its request in apps/client/src/data/topicsApi.ts and demoApi.ts (FR-011)
- [x] T006 [US1] Test then group the feed into the two parts, with the heading's note, in apps/client/src/sections/groups.ts (FR-001, FR-004, FR-005, FR-007, FR-012)
- [x] T007 [US1] Test then draw the part headings, their levels and the full cards in apps/client/src/sections/feedBlocks.tsx, apps/client/src/sections/sections.css and apps/client/src/pages/Feed.tsx (FR-002, FR-003, FR-013)

## Phase 4: User Story 2, find newsletters after reading them (P1)

**Goal**: Earlier and All newsletters. **Independent test**: finish a newsletter, find it under Earlier, then open All newsletters and find an older one.

- [x] T008 [US2] Test then draw Earlier and the All newsletters row in apps/client/src/sections/groups.ts and feedBlocks.tsx (FR-008, FR-010)
- [x] T009 [US2] Test then add the All newsletters feed, its title and Back to the same place in apps/client/src/pages/Feed.tsx (FR-009)

## Phase 5: User Story 3, the same split inside a topic (P2)

**Goal**: A topic has the same two parts. **Independent test**: open a topic with both kinds, then one with only articles.

- [x] T010 [US3] Test then draw a topic's two parts, its single list, and its own All newsletters in apps/client/src/pages/Feed.tsx and apps/client/src/sections/groups.ts (FR-014, FR-015)

## Phase 6: Polish

- [x] T011 Change principle VIII, version 4.6.0, in .specify/memory/constitution.md and the topic section description in CLAUDE.md (FR-016)
- [x] T012 Update the browser tests for the new layout and add apps/client/tests/ui/feed-parts.spec.ts, with axe, phone, computer and E-reader checks (SC-001, SC-002, SC-003)
- [x] T013 Compare how long the first screen takes with main, in the quickstart's sample app (SC-004)
- [x] T014 Run the `visual-qa` skill against the mockups and fix what it finds
- [x] T015 Refresh specs/139-newsletter-full-cards/ui-copy/review.json
- [ ] T016 Rename More stories in tooling/src/recording-scripts.ts, add this feature's flow, and record it once
- [x] T017 Converge, then update the README status here and in specs/137-feed-topic-sections/README.md

## Dependencies

- T002, then T003. T005 before T006, T007 before T008 to T010. T012 onward follow the stories.
- T004 can run beside T002 and T003.

## Implementation strategy

User Story 1 is the smallest useful version. All three ship in one pull request, because read newsletters need their place as soon as they leave the articles.

## Phase 7: Convergence

- [x] T018 Check in apps/client/tests/ui/feed-parts.spec.ts that the Articles heading is on a phone's first screen when every newsletter is read per SC-002 (partial)
