# Tasks: Keep the newsletter's name in the reading header

## Phase 1: User Story 1, the name stays while I read (P1)

**Independent test**: open an older pinned newsletter and wait past 30 seconds.

- [X] T001 [US1] Write failing tests in apps/client/src/pages/LetterHeld.test.tsx: name, subject, date and frame stay after the pinned group drops the letter; read, saved and Wrong topic controls keep working (FR-001 to FR-003)
- [X] T002 [US1] Add apps/client/src/feed/useHeldEntry.ts and use it in apps/client/src/pages/Letter.tsx, keeping the read state (FR-001 to FR-003)
- [X] T003 [US1] Use it for the Wrong topic menu item in apps/client/src/pages/Feed.tsx (FR-003)
- [X] T004 [US1] Add apps/client/tests/ui/letter-header-name.spec.ts for a long name on a narrow phone (FR-004)

## Phase 2: Polish

- [ ] T005 Visual QA report in specs/127-keep-letter-header-name/visual-qa/report.json and the recording

## Dependencies

T001, T002, T003, T004, T005 in order. No parallel work worth splitting.
