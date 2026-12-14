---

description: "Task list for removing the Gmail sync block from Settings"
---

# Tasks: Remove the Gmail sync section from Settings

**Input**: Design documents from `/specs/069-remove-gmail-sync-section/`

**Prerequisites**: plan.md, spec.md, research.md, quickstart.md

**Tests**: Required (constitution VI): tests are changed first and must fail before the code changes.

**Organization**: By user story. All paths are in the monorepo root.

## Phase 1: Setup

- [ ] T001 Run `pnpm install` and confirm `pnpm gate feature-context` shows spec 069

## Phase 2: User Story 1 - Settings › Gmail has no sync block (Priority: P1)

**Goal**: No "Gmail sync" text in any state of the Gmail section.

**Independent Test**: Open Settings in each state; the words "Gmail sync:" never appear.

### Tests first

- [ ] T002 [P] [US1] In `apps/client/src/pages/SettingsGmail.test.tsx`, replace the "offers to keep Gmail in sync" and "says Gmail sync is on" tests with tests that read-only and sync-on connections show no "Gmail sync:" text and no Turn on button, and keep the reconnect and not-connected tests
- [ ] T003 [P] [US1] In `apps/client/tests/ui/gmail-sync.spec.ts`, change "Settings keeps the offer…" to assert Settings shows no "Gmail sync" text (read-only and sync on), and replace the Snug spacing test for `.nr-gmail-sync` with an absence check; keep the feed notice tests

### Implementation

- [ ] T004 [US1] In `apps/client/src/pages/SettingsGmail.tsx`, delete the sync block (both states) and the now-unused imports (`LABEL_NAME`, `canOfferSync`); keep the connection line, reconnect message, Connect and Disconnect
- [ ] T005 [P] [US1] Remove the `.nr-gmail-sync` rules from `apps/client/src/pages/settings/settings.css`
- [ ] T006 [P] [US1] Check `apps/client/tests/ui/feed-pin-hide.spec.ts`, `apps/client/src/auth/useConnection.shell.test.tsx` and `tooling/src/recording-scripts.ts` for assertions or scripts tied to the removed block, and update them

## Phase 3: User Story 2 - Sync keeps working and stays offered (Priority: P1)

**Goal**: Nothing about sync or the feed notice changes.

**Independent Test**: The feed notice tests and sync worker tests still pass unchanged.

- [ ] T007 [US2] Run the feed notice tests (`apps/client/src/gmail/`) and `apps/client/tests/ui/gmail-sync.spec.ts` feed scenarios; confirm no sync source file other than `SettingsGmail.tsx` changed

## Phase 4: Polish

- [ ] T008 Visual QA of `/settings` in light, dark and e-ink at phone and desktop width (visual-qa skill), then `pnpm gate qa-report --write`
- [ ] T009 `pnpm record:ui "/settings?rec=gmail-sync" "/feed?rec=gmail-sync"`; publish as an artifact; comment the link on the PR; `pnpm record:link`
- [ ] T010 Final bookkeeping: tick tasks, update the spec README status, update the project memory note

## Dependencies

T002 and T003 before T004; T004 to T006 before T007; T007 before T008 to T010.
