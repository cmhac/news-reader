---
description: "Task list for spec 055: image switch in a dropdown for approved senders"
---

# Tasks: Image switch in a dropdown for approved senders

**Input**: Design documents from `/specs/055-approved-sender-options/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/approved-row.md, quickstart.md

**Tests**: Required (constitution VI): tests first.

## Format: `[ID] [P?] [Story] Description`

## Phase 1: Setup

- [x] T001 Confirm `.specify/feature.json` points at `specs/055-approved-sender-options`

## Phase 2: Foundational

- [x] T002 [P] Write failing tests for `SenderCaret` (label, aria-expanded, aria-controls, chevron direction, click) in apps/client/src/senders/SenderCaret.test.tsx
- [x] T003 Extract the caret button into apps/client/src/senders/SenderCaret.tsx and use it in apps/client/src/senders/SenderPreviews.tsx (spec 052 tests stay green)
- [x] T004 Rename the caret grid class `.nr-sender--waiting` to `.nr-sender--caret` for both groups in apps/client/src/senders/senderPreviews.css

## Phase 3: User Story 1 - Scan approved senders without the switch (P1) MVP

**Goal**: Closed approved rows: caret, name, address, count, Reject; no switch, no image hint.

**Independent Test**: Approved tab at 390 px: no switch visible, every row has a closed caret, each row no taller than a closed waiting row.

- [x] T005 [P] [US1] Write failing tests: each approved row has a closed "Settings for <name>" caret, no switch, no image text, in apps/client/src/pages/Senders.test.tsx
- [x] T006 [P] [US1] Write failing Playwright tests: closed approved rows at 320/390/1280 in three modes fit, pass axe, and are no taller than a closed waiting row, in apps/client/tests/ui/sender-settings.spec.ts
- [x] T007 [US1] Render approved rows with the caret layout and the count under the address (ApprovedRow) in apps/client/src/pages/Senders.tsx

## Phase 4: User Story 2 - Change one sender's image setting (P1)

**Goal**: The caret opens a panel with "Always load images" and its switch, saving as today.

**Independent Test**: Open one caret, flip the switch: `setAlwaysLoad` is called; other carets stay closed; the not-saved notice still shows on failure.

- [x] T008 [P] [US2] Write failing component tests for `useSenderSettings` (opens and closes, switch shows current value, onChange called, independent per sender) in apps/client/src/senders/SenderSettings.test.tsx
- [x] T009 [P] [US2] Extend Senders and Playwright tests: opening shows the switch with its value; flipping saves; Reject with the panel open still asks; 44 px targets, in apps/client/src/pages/Senders.test.tsx and apps/client/tests/ui/sender-settings.spec.ts
- [x] T010 [US2] Implement `useSenderSettings` returning `{caret, panel}` in apps/client/src/senders/SenderSettings.tsx and wire it into ApprovedRow in apps/client/src/pages/Senders.tsx
- [x] T011 [US2] Style the settings panel line (`.nr-sender-settings`, no extra top margin from `.nr-sender__setting`) in apps/client/src/senders/senderPreviews.css

## Phase 5: Polish

- [x] T012 [P] Add recording script '/sources/senders?group=approved&rec=settings' in tooling/src/recording-scripts.ts
- [x] T013 Visual QA (Snug, axe, screenshots vs design/png) and specs/055-approved-sender-options/visual-qa/report.json
- [x] T014 Merge main after PR 101 merges, then `/speckit-converge`, tick tasks and README status in specs/055-approved-sender-options/
- [ ] T015 Record, publish, comment on PR 103, `pnpm record:link`

## Dependencies

T002 → T003 → T004; US1 and US2 need T003-T004; T010 after T007; polish last; T015 after the last frontend commit.

## Parallel examples

T005 with T006; T008 with T009.

## Implementation strategy

US1 and US2 ship together (the switch must stay reachable). One push after converge.
