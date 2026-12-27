# Tasks: Keyboard never covers what you are typing into

## Phase 1: Tests first
- [ ] T001 [US1] Write apps/client/src/native/keyboardSpace.test.ts (covered height, pinch zoom, no text field, no visualViewport, cleanup)
- [ ] T002 [US1] Write apps/client/tests/ui/keyboard.spec.ts: viewport tag; shrunk page; shrunk visual viewport only; Edit topics search and results stay above the keyboard; closing restores

## Phase 2: User Story 1, topic search (P1)
- [ ] T003 [US1] Add interactive-widget=resizes-content in apps/client/index.html
- [ ] T004 [US1] Add apps/client/src/native/keyboardSpace.ts and start it in apps/client/src/main.tsx
- [ ] T005 [US1] Raise ion-app by the covered height and give bottom sheets the space in apps/client/src/app.css and apps/client/src/pages/collections.css

## Phase 3: User Story 2, every other text box (P2)
- [ ] T006 [US2] Extend keyboard.spec.ts to Wrong topic, New collection and a search page

## Phase 4: Polish
- [ ] T007 Visual QA report and recording

US2 depends on US1. No parallel work needed.
