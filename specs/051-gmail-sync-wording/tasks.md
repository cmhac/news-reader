---

description: "Task list for spec 051 Gmail sync wording"
---

# Tasks: Say "in sync" instead of "in step" in the Gmail sync offer

**Input**: Design documents from `/specs/051-gmail-sync-wording/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/ui-copy.md, quickstart.md

**Tests**: Required by the constitution (VI): tests are changed to the new wording first and must fail before the strings change.

**Organization**: Grouped by user story. Exact strings: [contracts/ui-copy.md](contracts/ui-copy.md).

## Format: `[ID] [P?] [Story] Description`

## Phase 1: Setup

- [ ] T001 Confirm the starting point: `grep -rn "in step" apps/client` lists only the files in plan.md (research R1)

## Phase 2: Foundational

No foundational work: each story edits its own files.

## Phase 3: User Story 1 - The feed notice says "in sync" (Priority: P1) 🎯 MVP

**Goal**: notice title and accessible name read "Keep Gmail in sync".

**Independent Test**: demo reader on `/feed?rec=gmail-sync` shows "Keep Gmail in sync"; the landmark has the same name.

- [ ] T002 [P] [US1] Change the notice lookups to "Keep Gmail in sync" in apps/client/src/gmail/SyncNotice.test.tsx, and assert no "in step" text; run it and see it fail
- [ ] T003 [P] [US1] Change the notice lookups to "Keep Gmail in sync" in apps/client/tests/ui/gmail-sync.spec.ts and apps/client/tests/ui/feed-pin-hide.spec.ts
- [ ] T004 [US1] Change the `aria-label` and title to "Keep Gmail in sync" and the doc comment in apps/client/src/gmail/SyncNotice.tsx; T002 passes

## Phase 4: User Story 2 - Settings › Gmail says "Gmail sync: on/off" (Priority: P1)

**Goal**: Settings line reads "Gmail sync: off" / "Gmail sync: on".

**Independent Test**: `/settings?rec=gmail-sync` shows "Gmail sync: off" with Turn on.

- [ ] T005 [P] [US2] Change the expected lines to "Gmail sync: off" / "Gmail sync: on" (and the no-offer check to /Gmail sync:/) and test names in apps/client/src/pages/SettingsGmail.test.tsx; run and see it fail
- [ ] T006 [P] [US2] Change the Settings lookups in apps/client/tests/ui/gmail-sync.spec.ts to "Gmail sync: off" / "Gmail sync: on"
- [ ] T007 [US2] Change both state lines in apps/client/src/pages/SettingsGmail.tsx and the comment in apps/client/src/pages/settings/settings.css; T005 passes

## Phase 5: User Story 3 - The return message says "Gmail sync is on" (Priority: P2)

**Goal**: the return message starts "Gmail sync is on."

**Independent Test**: the shell test for a return with the wider permission shows the new message.

- [ ] T008 [US3] Assert the message text starts "Gmail sync is on." and rename the test in apps/client/src/auth/useConnection.shell.test.tsx; run and see it fail
- [ ] T009 [US3] Change `SYNC_ON` in apps/client/src/auth/useConnection.ts; T008 passes

## Phase 6: Polish & Cross-Cutting

- [ ] T010 [P] Change the "in step" code comments to "in sync" in apps/client/src/auth/google.ts and remaining test names (gmail-sync.spec.ts "a reader already in sync")
- [ ] T011 [P] Update the quoted wording, with "(wording changed by spec 051)", in specs/040-gmail-labels-sync/README.md, specs/040-gmail-labels-sync/contracts/ui-states.md, specs/040-gmail-labels-sync/quickstart.md and specs/040-gmail-labels-sync/design/README.md (research R3)
- [ ] T012 Run client lint, typecheck, vitest and the gmail-sync and feed-pin-hide Playwright suites (quickstart steps 1-2, 4)
- [ ] T013 Visual QA (visual-qa skill): Snug, screenshots of /feed and /settings in light, dark and e-ink at 390 and 1280 px; write specs/051-gmail-sync-wording/visual-qa/report.json with `pnpm gate qa-report --write` and fill findings
- [ ] T014 Record `/feed?rec=gmail-sync` and `/settings?rec=gmail-sync` with `pnpm record:ui`, publish as an artifact, comment on PR 94, `pnpm record:link`
- [ ] T015 Converge, tick tasks, set spec README status, then push once and watch CI summary

## Dependencies & Execution Order

- T001 first. US1, US2, US3 are independent; inside each, the test task comes before the code task.
- T010-T011 any time after T001. T012 after T004, T007, T009. T013 after T012. T014 after the last frontend commit. T015 last.

## Parallel Example

T002, T003, T005, T006, T008 touch different files (T003 and T006 both edit gmail-sync.spec.ts, so do them together).

## Implementation Strategy

All three stories are tiny; ship them together in one commit after the tests fail first, then QA, record, converge and push once.
