# Tasks: Clean up the app's small text

**Input**: Design documents from `/specs/115-ui-copy-cleanup/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/ui-copy-gate.md, copy-decisions.md

**Tests**: Required by the constitution. Tests come before the code they cover.

**Organization**: By user story. User Story 3 (the skill and its checks) is built first, because the cleanup has to go through it.

## Phase 1: Setup

- [X] T001 Define what counts as interface text, the word limit and the exemptions in `tooling/ui-copy.yaml`

## Phase 2: Foundational

- [X] T002 [P] Write tests for reading text out of each kind of file in `tooling/tests/ui-copy-extract.test.ts`
- [X] T003 Read text out of TypeScript, HTML, manifest, SQL and Python files in `tooling/src/ui-copy/extract.ts`

## Phase 3: User Story 3 - Bad text can't creep back in (Priority: P1)

**Goal**: One skill holds the writing rules, and five checks make sure it was used.

**Independent test**: Follow "The checks" in quickstart.md.

- [X] T004 [P] [US3] Write a failing and a passing test for every rule in `tooling/tests/ui-copy-rules.test.ts`
- [X] T005 [P] [US3] Write tests for change detection, review building, gaps and rendering in `tooling/tests/ui-copy-review.test.ts`
- [X] T006 [US3] Write the rules in `tooling/src/ui-copy/rules.ts`
- [X] T007 [US3] Write the review logic for data-model.md `Copy review.entries` and `Copy review.notes` in `tooling/src/ui-copy/review.ts`
- [X] T008 [US3] Write tests for the gate on a temporary repository (staged text, moved text, merges, drafts, failure message) in `tooling/tests/ui-copy.test.ts`
- [X] T009 [US3] Write the gate in `tooling/src/ui-copy.ts` and register it in `tooling/src/gate.ts`
- [X] T010 [US3] Add the `copy` scope and its commit and pre-push jobs in `tooling/scopes.yaml` and `tooling/lefthook.template.yml`; regenerate `lefthook.yml` and `.github/generated/paths-filter.yml`
- [X] T011 [US3] Add the "Interface text" job to `.github/workflows/ci.yml` and to CI summary, and cover it in `tooling/tests/`
- [X] T012 [US3] Protect `tooling/ui-copy.yaml` in `tooling/src/ci-guards.ts`, with tests
- [X] T013 [P] [US3] Add the edit reminder in `tooling/claude-hooks/src/ui-copy-reminder.ts`, with tests
- [X] T014 [P] [US3] Add the Stop check in `tooling/claude-hooks/src/stop-ui-copy.ts`, with tests
- [X] T015 [US3] Register both hooks in `.claude/settings.json` and `tooling/claude-hooks/mapping.json`
- [X] T016 [US3] Write the skill in `.claude/skills/ui-copy/SKILL.md` and extend `tooling/tests/skills.test.ts`
- [X] T017 [US3] Point to the skill from `CLAUDE.md`, `.specify/memory/constitution.md` (principle VII, 4.2.0), `.claude/skills/visual-qa/SKILL.md`, `.claude/skills/design-mockups/SKILL.md` and `tooling/README.md`

## Phase 4: User Story 1 - The app only says what is true (Priority: P1)

**Goal**: The Gmail, deletion and feed order lines match what the app does.

**Independent test**: Steps 2 to 4 of "The wording" in quickstart.md.

- [X] T018 [US1] Write tests for a newsletter count that leaves saved ones out in `apps/client/tests/unit/`
- [X] T019 [US1] Leave saved newsletters out of the reject dialog, button and notice in `apps/client/src/` (FR-003)
- [X] T020 [US1] Correct the 16 accuracy lines of copy-decisions.md in `apps/client/src/` and update their tests, as a commit of their own (FR-001, FR-002, FR-004 to FR-006)

## Phase 5: User Story 2 - Less text to read (Priority: P1)

**Goal**: Every line in the app reads as approved.

**Independent test**: Compare each screen with copy-decisions.md.

- [X] T021 [US2] Apply the approved wording to the reader's screens in `apps/client/src/` and `packages/ui/src/`
- [X] T022 [US2] Update wording assertions in `apps/client/tests/` and `packages/ui/` to the approved wording

## Phase 6: User Story 4 - Errors say what to do, the same way each time (Priority: P2)

**Independent test**: Search the text for each standard event; each has one wording.

- [X] T023 [US4] Apply the standard messages in `apps/client/src/`, `packages/gmail-edge/src/` and `services/gmail/newsletters/`, with their tests

## Phase 7: User Story 5 - Admin, emails and alerts (Priority: P3)

**Independent test**: Render each email and open each Admin screen.

- [X] T024 [P] [US5] Apply the approved wording to the Admin screens in `apps/client/src/`, with their tests
- [X] T025 [P] [US5] Apply the approved wording to `supabase/templates/`, `packages/invite-edge/src/` and `services/alerts/`, with their tests

## Phase 8: Polish

- [X] T026 Compare the finished text with every entry of copy-decisions.md by script and fix each difference
- [X] T027 Run the ui-copy skill on this branch and commit `specs/115-ui-copy-cleanup/ui-copy/review.json` and `review.md`
- [X] T028 Run Snug, Playwright and axe, review every changed screen in light, dark and e-ink, check that every control keeps a spoken name (FR-013), and commit `specs/115-ui-copy-cleanup/visual-qa/report.json`
- [X] T029 Follow quickstart.md, including the trial of the blocks (SC-007) and the time each check takes (FR-025)
- [X] T030 Update `specs/115-ui-copy-cleanup/README.md`, project memory and the pull request text
- [X] T031 Before the push, merge main, bring text added by other merged features in line and list it in `specs/115-ui-copy-cleanup/copy-decisions.md` (FR-015)

## Dependencies

- Phase 2 before Phase 3; Phase 3 before every wording change.
- Phase 4 before Phases 5 to 7, so that corrections stay in a commit of their own.
- Phases 5, 6 and 7 can go in any order. Phase 8 is last.

## Parallel example

T004 and T005 touch different test files, as do T013 and T014, and T024 and T025.

## Implementation strategy

The skill and its checks are useful alone. The accuracy corrections come next, then the wording screen by screen. All of it ships in one pull request, as approved.

## Phase 9: Convergence

- [X] T032 Read the `name` of a component as text in `tooling/src/ui-copy/extract.ts`, with a test per FR-020 (partial)
- [X] T033 Read all files in one git process in `tooling/src/ui-copy.ts`, so each check stays under 5 seconds per FR-025 (partial)
- [X] T034 List spec 114's text and the small changes made while building in `specs/115-ui-copy-cleanup/copy-decisions.md` per FR-015 (partial)
- [X] T035 Line up a welcome point that lost its second line in `apps/client/src/pages/setup/setup.css`, with a test in `apps/client/tests/ui/onboarding.spec.ts` per US2/AC1 (partial)
