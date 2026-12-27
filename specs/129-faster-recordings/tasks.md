# Tasks: Faster UI recordings, made once

**Input**: Design documents from `/specs/129-faster-recordings/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/record-ui.md

**Tests**: required by the constitution (VI) and written first.

## Phase 1: Setup

- [X] T001 Confirm the branch, hooks and current main; no new dependency (`package.json`)

## Phase 2: Foundational

- [X] T002 [P] Tests for screen files (tests, fixtures and Markdown excluded) and their hash in `tooling/tests/recording-screens.test.ts`
- [X] T003 Implement `isScreenFile`, `screenFiles` and `screensHash` in `tooling/src/recording-screens.ts`

## Phase 3: User Story 1 - Record a change in seconds (P1)

**Goal**: a named flow becomes six stepped clips in seconds, in a new cloud thread. **Independent test**: quickstart 1 and 3.

- [X] T004 [P] [US1] Tests for arguments (none, `--all`, unknown option, unknown script, repeats) and clips at once in `tooling/tests/recording-options.test.ts`
- [X] T005 [P] [US1] Tests for the stepped page, frame list, ffmpeg arguments and browser path in `tooling/tests/recording-capture.test.ts`
- [X] T006 [US1] Implement `tooling/src/recording-options.ts` (FR-001, FR-002, FR-005)
- [X] T007 [US1] Implement the stepped page and encoding in `tooling/src/recording-capture.ts` (FR-003, FR-006)
- [X] T008 [US1] Rebuild `main` in `tooling/src/record-ui.ts` around named flows and parallel clips, refusing only uncommitted screen files

## Phase 4: User Story 2 - Real time when movement is the change (P1)

**Goal**: `--real-time` films normal video, all clips at once. **Independent test**: quickstart 2.

- [X] T009 [P] [US2] Tests for the missing-ffmpeg repair and the page's stepped or real-time label in `tooling/tests/recording-capture.test.ts` and `tooling/tests/record-ui.test.ts`
- [X] T010 [US2] Implement the repair in `tooling/src/recording-capture.ts` and the label and data-model.md `Manifest.pace` in `tooling/src/record-ui.ts` (FR-006, FR-009)

## Phase 5: User Story 3 - Record once (P1)

**Goal**: only a changed screen calls for another recording. **Independent test**: quickstart 6.

- [X] T011 [P] [US3] Tests for the hash rule, older manifests and failed clips in `tooling/tests/recording-check.test.ts`
- [X] T012 [P] [US3] Tests for the "No screen change" comment and old links in `tooling/tests/recording-link.test.ts`
- [X] T013 [US3] Implement data-model.md `Manifest.screens` and `Manifest.failed` in `tooling/src/recording-check.ts` (FR-010)
- [X] T014 [US3] Accept the data-model.md No-screen-change statement `reason` in `tooling/src/recording-link.ts` (FR-011, FR-012)

## Phase 6: User Story 4 - A broken flow costs seconds (P2)

**Goal**: one failing step ends one clip. **Independent test**: quickstart 4 and 5.

- [X] T015 [P] [US4] Tests for the 8 second limit and step names in `tooling/tests/recording-scripts.test.ts`, and failed clips in `tooling/tests/record-ui.test.ts`
- [X] T016 [US4] Implement the limit and step names in `tooling/src/recording-scripts.ts` and keep good clips in `tooling/src/record-ui.ts` (FR-007, FR-008)
- [X] T017 [US4] Run every saved flow on current main and repair or remove the broken ones in `tooling/src/recording-scripts.ts` (FR-013)

## Phase 7: The rule, and checks

- [X] T018 Tests for the new wording in `tooling/claude-hooks/tests/claude-md.test.ts`, `skills.test.ts` and `stop-visual-qa.test.ts`
- [X] T019 Update `.specify/memory/constitution.md` (4.4.0), `CLAUDE.md`, `.claude/skills/visual-qa/SKILL.md`, `tooling/src/recording-steps.ts`, `tooling/README.md`, `tooling/claude-hooks/src/stop-visual-qa.ts` and `tooling/claude-hooks/mapping.*` (FR-004, FR-014)
- [X] T020 Run the quickstart and record the timings in `specs/129-faster-recordings/quickstart.md` (SC-001 to SC-005)
- [X] T021 Converge, tick tasks, update `specs/129-faster-recordings/README.md`

## Dependencies & Execution Order

T002-T003 come first. US1 before US2 and US4 (same command). US3 needs only T003. Phase 7 comes last.

**Parallel**: T004 with T005; T011 with T012.

## Implementation Strategy

US1 alone already saves most of the time. All four stories ship together, because the rule text describes them all.
