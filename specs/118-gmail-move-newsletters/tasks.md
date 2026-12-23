# Tasks: Move approved newsletters out of the Gmail inbox

**Input**: Design documents from `/specs/118-gmail-move-newsletters/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/

**Tests**: Required (constitution VI), written before the code they cover.

## Phase 1: Setup

- [X] T001 Start the local Supabase stack and confirm `supabase test db` passes on the untouched `supabase/` folder

## Phase 2: Foundational (contract and database)

- [X] T002 [P] Add `GmailAccount.move_newsletters_since` and `GmailAccount.inbox_cleared_at` (constraints: `data-model.md`) to packages/contracts/schemas/gmail-account.schema.json, and `GmailSyncChange.leave_inbox` (constraints: `data-model.md`) to packages/contracts/schemas/gmail-sync-change.schema.json; raise both `x-version`s and packages/contracts/VERSION; regenerate types
- [X] T003 [P] Add valid and invalid fixtures for the new fields in packages/contracts/fixtures/
- [X] T004 Write failing database tests in supabase/tests/database/43_gmail_move_newsletters.test.sql: default off, own row only, refused without permission, arrival, clear-out matching, stale turn-on, turning off, losing the permission, grants
- [X] T005 Write supabase/migrations/20261223170000_gmail_move_newsletters.sql: columns `GmailAccount.move_newsletters_since`, `GmailAccount.inbox_cleared_at` and `GmailSyncChange.leave_inbox` per `data-model.md`, both functions per contracts/move-newsletters.md, the arrival trigger and the permission trigger

**Checkpoint**: database tests pass

## Phase 3: User Story 1 - Newsletters go to a folder instead of the inbox (P1)

**Goal**: a switch that makes arriving newsletters leave the inbox

**Independent Test**: turn it on, store a newsletter, run the worker: label added, INBOX and UNREAD removed

- [X] T006 [P] [US1] Failing worker tests for the leave-inbox wish in services/gmail/newsletters/tests/test_nl_gmail_sync.py and test_nl_store.py
- [X] T007 [US1] Read `leave_inbox` and `move_newsletters_since` in services/gmail/newsletters/src/news_reader_gmail_newsletters/store.py and remove INBOX in gmail_sync.py; count moves in the run log in runner.py
- [X] T008 [P] [US1] Failing client tests for the switch: apps/client/src/pages/settings/MoveNewsletters.test.tsx, apps/client/src/auth/google.test.ts, apps/client/src/auth/useConnection.test.tsx
- [X] T009 [US1] Read and save the choice in apps/client/src/auth/google.ts and useConnection.ts; add the row in apps/client/src/pages/settings/MoveNewsletters.tsx and apps/client/src/pages/SettingsGmail.tsx; make it work in the sample app in apps/client/src/shell/AppContext.tsx
- [X] T010 [US1] Update the Privacy page in apps/client/src/pages/Privacy.tsx and its test in public.test.tsx

## Phase 4: User Story 2 - Clearing out what is already there (P2)

**Goal**: turning on also moves stored newsletters still in the inbox

**Independent Test**: stored newsletters and other mail in the inbox; turn on, run the worker; only the newsletters move

- [X] T011 [US2] Failing tests for the one-time clear-out in services/gmail/newsletters/tests/test_nl_gmail_sync.py, test_nl_store.py, test_nl_gmail.py and test_nl_runner.py
- [X] T012 [US2] Add the clear-out to services/gmail/newsletters/src/news_reader_gmail_newsletters/{gmail_sync,store,gmail,runner}.py
- [X] T013 [US2] Extend the local-stack test in services/gmail/newsletters/tests/test_nl_integration.py: turn on, clear out, arrive, turn off

## Phase 5: User Story 3 - Turning it off, or moving one back (P2)

**Goal**: stopping is immediate, and a newsletter put back stays

**Independent Test**: turn off with a move waiting: it is not moved; read a moved newsletter: no new move

- [X] T014 [US3] Failing tests, then the check before each group that leaves the inbox, in services/gmail/newsletters/tests/test_nl_gmail_sync.py and src/news_reader_gmail_newsletters/gmail_sync.py

## Phase 6: User Story 4 - Readers who only gave read access (P3)

**Goal**: an honest off row with Allow

**Independent Test**: a read-only connection shows Allow and no switch

- [X] T015 [US4] Tests and the read-only row in apps/client/src/pages/settings/MoveNewsletters.tsx

## Phase 7: Polish

- [X] T016 Playwright and axe tests for every state in three modes at two widths in apps/client/tests/ui/gmail-move.spec.ts, with the stub in apps/client/tests/support-supabase.ts
- [X] T017 Visual QA of Settings and Privacy; report in specs/118-gmail-move-newsletters/visual-qa/
- [X] T018 Copy review in specs/118-gmail-move-newsletters/ui-copy/
- [X] T019 Recording script in tooling/src/recording-scripts.ts and the recording
- [X] T020 Update the README status of specs/040-gmail-labels-sync/README.md, which says mail is never archived

## Dependencies

T001 → T002 to T005 → everything else. US1 before US2 and US3 (same worker files). US4 needs T009. Polish last.

## Parallel Examples

T002 and T003; T006 and T008 (worker and client).

## Implementation Strategy

US1 alone is a usable first version. All four stories ship together in one pull request.

## Phase 8: Convergence

- [X] T021 Correct services/gmail/newsletters/README.md, which says the worker never changes anything in the inbox, per FR-003 (contradicts)
