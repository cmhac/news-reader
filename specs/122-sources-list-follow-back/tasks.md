# Tasks: Sources as one searchable list, a small Follow button and back buttons

**Input**: [spec.md](spec.md), [plan.md](plan.md), [research.md](research.md)

Tests are written before the code they cover (constitution VI). Paths are under `apps/client/` unless they start with another folder.

## Phase 1: Shared pieces

- [X] T001 [P] Test then write the back arrow in src/nav/BackButton.tsx, and let src/nav/origin.ts record `/feed` as an origin; with no origin the arrow is named "Back to Feed", since "all sources" no longer names anything
- [X] T002 [P] Test then write the heading Follow button in src/follow/SmallFollow.tsx and follow.css: small square, plus or check, 44px tap area
- [X] T003 [P] Test then write the in-memory "Show hidden items" hook in src/feed/showHidden.ts

## Phase 2: US1 Find a source in a long list (P1)

- [X] T004 [US1] Test then write building, sorting, lettering, filtering and searching rows in src/pages/sources/sourceList.ts
- [X] T005 [US1] Test then write the search, Add, filter and list view in src/pages/sources/SourceList.tsx
- [X] T006 [US1] Rewrite src/pages/Sources.tsx around it (stop following, Undo, confirmation, reconnect notice, empty and error states), updating its tests first
- [X] T007 [US1] Move the rows kept after the list into SourceList.tsx and delete src/pages/sources/NewsletterReview.tsx, porting the tests that still apply

## Phase 3: US2 The feed without a Sources button (P1)

- [X] T008 [US2] Update the feed tests, then remove the button and panel from src/pages/Feed.tsx, delete SourceFilter.tsx and sourceFilter.css, and read the hidden items hook
- [X] T009 [US2] Test then add the switch in src/pages/settings/SettingsFeed.tsx and src/pages/Settings.tsx

## Phase 4: US3 Review row (P2)

- [X] T010 [US3] Test then add the review row in SourceList.tsx, and point src/senders/SendersBanner.tsx at the review screen

## Phase 5: US4 Small Follow button (P2)

- [X] T011 [US4] Test then use SmallFollow in src/topics/FollowTopic.tsx and src/pages/Feed.tsx, top right of the heading
- [X] T012 [US4] Test then use it in src/pages/sources/OutletPreview.tsx in place of the bottom bar

## Phase 6: US5 Always a back button (P2)

- [X] T013 [US5] Test then add the arrow to topic pages in src/pages/Feed.tsx
- [X] T014 [US5] Test then add it to src/pages/sources/RequestOutlet.tsx and src/pages/Senders.tsx, and use BackButton in the pages that draw their own

## Phase 7: Polish

- [ ] T015 Update the browser tests in tests/ui/ and add ones for the list, the review row, Follow, back and Settings
- [ ] T016 Update tooling/src/recording-scripts.ts for the removed button
- [ ] T017 Update the status lines of the earlier spec READMEs this changes (specs/058, specs/043, specs/092)
- [ ] T018 Copy review with the ui-copy skill (specs/122-sources-list-follow-back/ui-copy/)
- [ ] T019 Visual QA in light, dark and e-ink with the visual-qa skill and its report
- [ ] T020 Record the screens, push, and get CI summary green

## Dependencies

Phase 1 first. US1 before US3. US2 and US4 and US5 share Feed.tsx, so they run in order.
