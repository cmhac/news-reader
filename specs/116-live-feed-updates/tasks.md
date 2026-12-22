# Tasks: The feed updates itself

Tests come before the code they cover.

## Phase 1: User Story 1 - New items join on their own (P1)

**Independent test**: a check adds every new item with no popup, however many arrived.

- [X] T001 [US1] Unit tests in apps/client/src/feed/useFeed.test.tsx: a check merges new items at their ranked place, across more than one page, with no duplicates; a locally hidden item does not return; a result for an old filter is ignored; a failed check changes nothing; only a reader's check sets `checking`
- [X] T002 [US1] Merge-on-check in apps/client/src/feed/useFeed.ts; remove `newCount` and `showNew`
- [X] T003 [US1] Remove `newSince` from apps/client/src/data/feedApi.ts and apps/client/src/data/demoApi.ts and their tests
- [X] T004 [US1] Remove the popup from apps/client/src/pages/Feed.tsx and `.nr-pill` from apps/client/src/app.css; update apps/client/src/pages/Feed.test.tsx

## Phase 2: User Story 2 - What is on screen stays put (P1)

**Independent test**: scrolled down, an added item above does not move the top item on screen.

- [X] T005 [US2] Unit tests in apps/client/src/pages/feedPlace.test.ts for which changes need place-keeping
- [X] T006 [US2] Browser tests in apps/client/tests/ui/feed-live.spec.ts (scrolled, at top, ranked into view, back from a newsletter, more than a page); replace the popup test in apps/client/tests/ui/feed.spec.ts
- [X] T007 [US2] Keep the visible item in place in apps/client/src/pages/feedPlace.ts and apps/client/src/pages/Feed.tsx

## Phase 3: User Story 3 - E-reader (P2)

**Independent test**: page 3 is unchanged by a check; page 1 shows the new item.

- [X] T008 [US3] Tests in apps/client/src/pages/Feed.test.tsx or a pager test, and apps/client/tests/ui/feed-live.spec.ts, for page 1, a later page and paging back
- [X] T009 [US3] apps/client/src/ereader/useFeedPager.ts and the pager keys in apps/client/src/pages/Feed.tsx

## Phase 4: Polish

- [X] T010 Note the replaced popup in the README status of specs/023-client-feed, specs/076-live-pinned-newsletters and specs/093-rarity-time-credit
- [ ] T011 Visual QA report specs/116-live-feed-updates/visual-qa/report.json and recording
