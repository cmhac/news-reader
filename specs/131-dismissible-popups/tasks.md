# Tasks: Dismissible popups

**Input**: [spec.md](spec.md), [plan.md](plan.md), [research.md](research.md)

## Phase 1: Setup

No setup needed.

## Phase 2: Foundational

- [ ] T001 Tests for the shared bar (Close, action, Escape, focus return, error role) in apps/client/src/pages/PopupBar.test.tsx
- [ ] T002 Shared bar in apps/client/src/pages/PopupBar.tsx

## Phase 3: User Story 1 - Close button (P1)

- [ ] T003 [US1] Tests that each popup closes without undoing, in apps/client/src/pages/PopupDismiss.test.tsx
- [ ] T004 [US1] dismissHide in apps/client/src/feed/useFeed.ts and dismissMessage in apps/client/src/senders/useSenders.ts
- [ ] T005 [US1] Use PopupBar in Feed.tsx, Sources.tsx, SavedBar.tsx, ereader/EreaderSwitch.tsx, Senders.tsx, sources/NewsletterSources.tsx and setup/StepReview.tsx under apps/client/src; delete UndoBar.tsx
- [ ] T006 [US1] Styles and placement (FR-005, FR-007) in apps/client/src/app.css and apps/client/src/topics/topics.css

## Phase 4: User Story 2 - Swipe (P2)

- [ ] T007 [US2] Swipe tests (past, short, over a button, E-reader) in apps/client/src/pages/PopupBar.test.tsx
- [ ] T008 [US2] Swipe in apps/client/src/pages/PopupBar.tsx

## Phase 5: Polish

- [ ] T009 Browser tests for size, placement and swipe in apps/client/tests/ui/popup-dismiss.spec.ts
- [ ] T010 Copy review, visual QA report and recording

## Dependencies

T001 and T002 first, then User Story 1, then User Story 2.
