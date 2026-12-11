---

description: "Task list for spec 037: plain-English README in every spec folder"
---

# Tasks: Plain-English README in every spec folder

**Input**: Design documents from `/specs/037-spec-readmes/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/

**Tests**: Required by the constitution (principle VI): spec-check tests are written before the check code, and the broken-change self-test gets a case.

**Organization**: Tasks are grouped by user story.

## Format: `[ID] [P?] [Story] Description`

## Phase 1: Setup

- [X] T001 Write the README guide `.specify/extensions/readme/templates/readme-template.md` with the six headings and writing rules from data-model.md (Spec README: In short, What problem this solves, What changes, Where it fits, Status, Links) and contracts/readme-guide.md
- [X] T002 Write the extension manifest `.specify/extensions/readme/extension.yml` per contracts/readme-extension.md (command speckit.readme.update; mandatory hooks after_specify, after_clarify, after_plan)
- [X] T003 Write the command `.specify/extensions/readme/commands/speckit.readme.update.md` (resolve feature dir and readme-template, write if missing, refresh if scope changed, never touch design/README.md, about 150 to 300 words)
- [X] T004 Write `.specify/extensions/readme/README.md` explaining the extension and the reinstall command after a Spec Kit upgrade

## Phase 2: Foundational

- [X] T005 Install the extension with `specify extension add --dev` (Spec Kit 1.4.8) so it writes `.specify/extensions.yml`, `.specify/extensions/.registry` and `.claude/skills/speckit-readme-update/SKILL.md`; verify `resolve-template.sh readme-template --json` returns the guide (quickstart steps 1 to 3)

## Phase 3: User Story 2 - Every new spec gets a README automatically (P1)

**Goal**: `/speckit-specify` ends with a README written by the after_specify hook.

**Independent test**: quickstart steps 1 to 3; the hook appears in the stock specify skill's post-execution hook list.

- [X] T006 [US2] Run `/speckit-readme-update` (the new skill only loads in a new session, so its generated steps were followed directly in this one) for this feature to write `specs/037-spec-readmes/README.md`, proving the command end to end

## Phase 4: User Story 4 - A missing README is caught before merge (P2)

**Goal**: The spec check fails on a changed spec folder without a valid README, and when the readme extension or its hook is missing.

**Independent test**: quickstart steps 5 to 7.

- [X] T007 [P] [US4] Add failing tests in `tooling/tests/spec-check.test.ts`: `checkReadme` (missing, empty, missing heading, placeholder token, `$ARGUMENTS`, valid; design/README.md does not count), `changedSpecDirs` (only folders changed), `checkReadmeExtension` (missing, not installed, hook optional/disabled/missing, valid), and `main` failing on a changed folder without a README while ignoring unchanged ones
- [X] T008 [US4] Implement `checkReadme`, `changedSpecDirs`, `checkReadmeExtension` and wire them into `main` in `tooling/src/spec-check.ts` per contracts/readme-guide.md (Spec README headings and placeholders from data-model.md) and contracts/readme-extension.md; extend the fix text
- [X] T009 [US4] Add a broken-change case "spec folder without README" to `tooling/src/selftest.ts` and its expectation in the self-test tests under `tooling/tests/`
- [X] T010a [US4] Let `checkBranchName` in `tooling/src/spec-check.ts` ignore other spec folders' root README.md (FR-012), test first in `tooling/tests/spec-check.test.ts`
- [X] T010 [US4] Update existing test fixtures that create spec folders or extensions.yml (e.g. `tooling/tests/spec-check.test.ts`, `tooling/src/selftest.ts` temp repos) so they include a README and the readme extension where they expect a pass

## Phase 5: User Story 1 - A newcomer understands any spec folder (P1)

**Goal**: Every spec folder on main has a README accurate to what shipped.

**Independent test**: quickstart step 4; read five at random.

- [X] T011 [P] [US1] Backfill READMEs for specs/001 to specs/008 (`specs/00[1-8]-*/README.md`) from each folder's spec, plan and later folders that changed it
- [X] T012 [P] [US1] Backfill READMEs for specs/009 to specs/017 (`specs/009-*` to `specs/017-*`), noting work removed or replaced by 018
- [X] T013 [P] [US1] Backfill READMEs for specs/018 to specs/025 (`specs/018-*` to `specs/025-*`)
- [X] T014 [P] [US1] Backfill READMEs for specs/026 to specs/033 (`specs/026-*` to `specs/033-*`), noting 029 replaced by 033
- [X] T015 [US1] Merge `main` into the branch and backfill any new spec folder (034 and later) found there

## Phase 6: User Story 3 - READMEs stay current (P2)

**Goal**: Clarify and plan refresh the README.

**Independent test**: `.specify/extensions.yml` lists the readme hook under after_clarify and after_plan as mandatory; the command's text covers the refresh case.

- [X] T016 [US3] Verify the after_clarify and after_plan hooks are registered (quickstart step 2) and that the stock clarify and plan skills' post-execution sections will run them

## Phase 7: Polish

- [X] T017 [P] Document the README rule in `CLAUDE.md` (Spec Kit section and spec-check description) and `tooling/README.md` (spec-check row)
- [X] T018 Run `pnpm gate spec-check`, `pnpm gate selftest`, `pnpm check:tooling` (coverage floor and changed lines) and fix failures
- [ ] T019 Update the PR description (skills run), push, watch CI until CI summary passes, comment on issue #67

## Dependencies

- Setup (T001 to T004) → T005 → T006.
- T007 before T008 (tests first); T008 before T009, T010.
- Backfill (T011 to T014) is independent of the check and can run in parallel; T015 last before the final push.
- Polish after all stories.

## Parallel examples

- T011, T012, T013, T014 touch different folders.
- T007 and T017 touch different files.

## Implementation strategy

MVP is US2 plus US4 (new specs get a README and the check enforces it); then the backfill (US1) makes the check's promise true for every existing folder; US3 comes free with the hooks.

## Phase 8: Convergence

- [X] T020 Trim `specs/037-spec-readmes/README.md` to under 300 words per SC-002 (partial)
