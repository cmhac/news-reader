# Tasks: Header Skeletons

## Phase 1: Foundation

- [X] T001 Failing unit test, then `apps/client/src/shell/TitleSkeleton.tsx` and its styles in `apps/client/src/app.css` (still in e-reader mode and reduced motion)

## Phase 2: User Story 1, one source's feed

- [X] T002 [US1] Failing tests in `apps/client/src/pages/Feed.test.tsx` (pending shows skeleton, finished without name shows fallback)
- [X] T003 [US1] Implement in `apps/client/src/pages/Feed.tsx`

## Phase 3: User Story 2, other headers

- [X] T004 [US2] Failing tests, then topic title in `apps/client/src/pages/Feed.tsx`
- [X] T005 [P] [US2] Failing tests, then collection title in `apps/client/src/pages/Saved.tsx`
- [X] T006 [P] [US2] Failing tests, then newsletter header in `apps/client/src/pages/Letter.tsx` and `packages/ui/src/components/LetterFrame/LetterFrame.tsx`
- [X] T007 [P] [US2] Failing tests, then pass heading in `apps/client/src/pages/admin/RunDetail.tsx`

## Phase 4: Polish

- [X] T008 Browser tests in `apps/client/tests/ui/header-skeletons.spec.ts`, including that content below the header does not move
- [X] T009 Copy review in `specs/130-header-skeletons/ui-copy/`, visual QA report, recording
