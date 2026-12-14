# Tasks: Fix Android two-swipe back from newsletters

**Input**: Design documents from `/specs/068-fix-android-newsletter-back/`

## Phase 1: User Story 1 - One back swipe returns to the feed (Priority: P1)

**Goal**: opening a newsletter adds one history step however often its content changes.

**Independent Test**: `pnpm e2e tests/ui/letter-history.spec.ts --project=desktop --project=phone` in `apps/client`.

- [x] T001 [US1] Write the failing regression test counting history steps after Load images, and back returning to the feed, in apps/client/tests/ui/letter-history.spec.ts
- [x] T002 [US1] Give the newsletter frame a `key` equal to its content in apps/client/src/pages/Letter.tsx
- [x] T003 [US1] Give the public newsletter frame the same `key` in apps/client/src/pages/SharedLetter.tsx

## Phase 2: User Story 2 - Same on every platform (Priority: P2)

**Goal**: no change on desktop, phone widths or the shared page.

- [x] T004 [US2] Run the existing letter and shared-letter UI suites (apps/client/tests/ui/letter.spec.ts, newsletter-dark.spec.ts, public-pages.spec.ts, item-menu-sharing.spec.ts) and the Vitest Letter tests in apps/client/src/pages/Letter.test.tsx and SharedLetter.test.tsx; all pass unchanged

## Phase 3: Polish

- [x] T005 Run `pnpm gate snug`, visual QA in light, dark and e-ink for the newsletter screen, and write specs/068-fix-android-newsletter-back/visual-qa/report.json
- [ ] T006 Record the newsletter screen with `pnpm record:ui`, publish the artifact and comment its link on the pull request
- [ ] T007 Update specs/068-fix-android-newsletter-back/README.md status and tick tasks before the single push

## Dependencies

T001 before T002 and T003; T004 after T003; T005 to T007 last.

## Phase 4: Convergence

- [x] T008 Add a light or dark mode history test (US1 acceptance scenario 3) in apps/client/tests/ui/letter-history.spec.ts per US1/AC3 (partial)
- [x] T009 Adjust the two checks that assumed one long-lived frame, keeping every visible assertion, in apps/client/tests/ui/letter.spec.ts and apps/client/src/pages/Letter.test.tsx per FR-003 (partial)
