# Tasks: A read newsletter leaves the cards at once

## Phase 1: User Story 1 - What I've read gets out of the way (P1)

Independent test: finish a card, go back, it is not among the cards.

- [X] T001 [US1] Replace the wait tests with leave-at-once, open, mark-unread, stale-check and hide tests in apps/client/src/feed/useFeed.test.tsx and apps/client/src/pages/Feed.test.tsx
- [X] T002 [US1] Move a read, not open, newsletter out of the cards, keep a stale check from putting it back, and put one marked unread straight back, in apps/client/src/feed/useFeed.ts
- [X] T003 [US1] Delete apps/client/src/feed/leaving.ts, its test, and its uses in apps/client/src/pages/Feed.tsx and apps/client/src/auth/useConnection.ts
- [X] T004 [US1] Update apps/client/tests/ui/feed-pin-leave.spec.ts, letter-finish.spec.ts, feed-pin-hide.spec.ts and feed-sections.spec.ts

## Phase 2: Polish

- [X] T005 Shorten the pinned-leave flow in tooling/src/recording-scripts.ts
- [X] T006 Note in specs/128-finish-before-read/README.md and specs/146-read-sooner/README.md that the wait has ended
- [ ] T007 Visual QA, report and one recording (specs/147-read-to-earlier/visual-qa/)

T001 to T003 are done in order; T004 and T005 can run in parallel.
