---

description: "Task list for spec 021 contract changes in any pull request"
---

# Tasks: Contract changes in any pull request

**Input**: Design documents from `specs/021-contract-changes-in-any-pr/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/gates.md, quickstart.md

**Tests**: Required (constitution VI, spec FR-015): every test task comes before the code it covers and must fail first.

**Organization**: Grouped by user story. US1 (no ownership rule) and US4 (new checks) are both P1; US4's checks are built before the guard is removed so the repository never sits without enforcement.

## Format: `[ID] [P?] [Story] Description`

## Phase 1: Setup

- [X] T001 Confirm `pnpm install` ran, Lefthook hooks are installed (`.git/hooks/pre-commit`, `pre-push`), and `pnpm gate selftest` and `pnpm check:tooling` pass on the branch before any change

---

## Phase 2: Foundational (shared path list)

- [X] T002 [P] Write failing tests for `CONTRACT_PATHS` and `contractFiles()` (each path in data-model.md "Contract path" matches; unrelated paths and look-alikes such as `packages/contracts-extra/` or `supabase/config.jsonc` do not; order kept, duplicates dropped) in tooling/tests/contract-paths.test.ts
- [X] T003 Implement `CONTRACT_PATHS` and `contractFiles(files)` per data-model.md "Contract path" in tooling/src/contract-paths.ts

**Checkpoint**: one definition of the contract paths exists for the new checks.

---

## Phase 3: User Story 4 - Contract changes are checked, not just allowed (Priority: P1)

**Goal**: The three technical checks from the clarification exist and run in hooks and CI.

**Independent Test**: quickstart steps 4, 5 and 6.

### Tests (write first, see them fail)

- [X] T004 [P] [US4] Write failing tests for the `migration-tests` gate per contracts/gates.md and data-model.md "Migration change": no migration changed passes; migration plus a `supabase/tests/` change passes; migration alone fails with exit 1 naming each migration and the four-part message; missing `--base` or an unknown flag exits 2, in tooling/tests/migration-tests.test.ts
- [X] T005 [P] [US4] Write failing tests in tooling/tests/ci-run.test.ts: `ciCommand('pnpm gate migration-tests --base origin/main', BASE)` uses BASE; a contract-guard command is no longer rewritten
- [X] T006 [P] [US4] Write failing tests in tooling/tests/ci-summary.test.ts: with `--base` and changed contract files the output contains "This pull request changes the data contract" and each file; with `--base` and no contract file, or without `--base`, it does not; the exit code is unchanged by the notice
- [X] T007 [P] [US4] Add the failing-direction test "every public table has a contract schema" per data-model.md "Table-backed schema" to packages/contracts/tests/db-match.test.ts (catalogue query on `information_schema.tables`, `table_schema = 'public'`, `table_type = 'BASE TABLE'`)
- [X] T008 [P] [US4] Write a failing self-test expectation for a case named "migration without a database test" in tooling/tests/selftest.test.ts

### Implementation

- [X] T009 [US4] Implement the gate in tooling/src/migration-tests.ts (uses `changedSince` and `formatFailure`; dependencies injectable for tests) and register `'migration-tests'` in tooling/src/gate.ts
- [X] T010 [US4] Add the `migration-tests` base rewrite to `ciCommand` in tooling/src/ci-run.ts
- [X] T011 [US4] Add `--base` and the contract notice to tooling/src/ci-summary.ts using `contractFiles` from tooling/src/contract-paths.ts (changed-files dependency injectable)
- [X] T012 [US4] Add the "migration without a database test" case to tooling/src/selftest.ts
- [X] T013 [US4] Add the pre-push job from contracts/gates.md before `database` in tooling/lefthook.template.yml, then run `pnpm gate lefthook --write` (lefthook.yml) and `pnpm gate ci-filters --check`
- [X] T014 [US4] In .github/workflows/ci.yml, give the `ci-summary` job's checkout `fetch-depth: 0` and pass `--base "$BASE"` to `pnpm gate ci-summary`; check tooling/tests/workflow-rules.test.ts still passes
- [X] T015 [US4] Run the database job locally (`supabase db reset --local && supabase test db && pnpm --filter @news-reader/contracts test:db`) and confirm the new table test passes on the current migrations

**Checkpoint**: every new check works; the old guard still exists.

---

## Phase 4: User Story 1 - A feature changes the contract in its own pull request (Priority: P1)

**Goal**: Nothing fails because of which branch changed the contract.

**Independent Test**: quickstart steps 1, 2 and 3.

- [X] T016 [US1] Delete tooling/src/contract-guard.ts and tooling/tests/contract-guard.test.ts; remove `'contract-guard'` from tooling/src/gate.ts; remove the guard rewrite from tooling/src/ci-run.ts and its lines in tooling/tests/ci-run.test.ts
- [X] T017 [US1] Remove the "contract edit from another feature" case and the `guardMain` import from tooling/src/selftest.ts and its name from tooling/tests/selftest.test.ts
- [X] T018 [US1] Remove the "contract guard" pre-commit job from tooling/lefthook.template.yml and regenerate lefthook.yml with `pnpm gate lefthook --write`
- [X] T019 [US1] Replace the `contract-guard` row with a `migration-tests --base REF` row in tooling/README.md, and mention the CI summary contract notice in the `ci-summary` row
- [X] T020 [US1] Run `pnpm check:tooling` and `pnpm gate selftest`; confirm the tooling coverage floor in tooling/coverage-floors.json is not lowered (FR-011)

**Checkpoint**: contract files can be committed from any branch; `pnpm gate contracts` still enforces versions.

---

## Phase 5: User Story 2 - Every written rule says the same thing (Priority: P1)

**Goal**: Constitution, CLAUDE.md and skills describe in-PR contract changes.

**Independent Test**: the old-rule search in spec US2 finds nothing outside historical specs.

- [X] T021 [P] [US2] Update tooling/claude-hooks/tests/skills.test.ts first: `contract-change` must mention `pnpm gate contracts --write`, `x-version`, `VERSION`, fixtures, `db-migration` and the pull request description, and must not tell the reader to ask the coordinator or wait for a contract feature; `db-migration` must not route through a separate request
- [X] T022 [P] [US2] Update tooling/claude-hooks/tests/claude-md.test.ts first: CLAUDE.md does not contain "ask the coordinator" for contract changes, "contract-change feature" or "Other features use the `contract-change` skill"
- [X] T023 [US2] Amend .specify/memory/constitution.md: principle V without the ownership clause, version 3.0.0, Last Amended 2026-12-10, Sync Impact Report (drafted by /speckit-constitution and, as that skill requires, removed before commit; its content is in the PR description)
- [X] T024 [US2] Update CLAUDE.md: Workflow "Stay in your own feature's folders" line (contract changes ride in the feature's own PR; other features' files still go through the coordinator), Contract section's last sentence, the gate list (`contract-guard` out, `migration-tests` in), and the Skills table row for `contract-change`
- [X] T025 [US2] Rewrite .claude/skills/contract-change/SKILL.md as in-PR steps (schema first, `pnpm gate contracts --write`, raise `x-version` and `packages/contracts/VERSION`, fixtures, migration plus database test via `db-migration`, worker-core interfaces, say so in the PR description, handle a parallel PR's version clash by merging main in)
- [X] T026 [US2] Update .claude/skills/db-migration/SKILL.md so contract migrations are written in the same pull request as the schema change, and mention the `migration-tests` and table-has-schema checks
- [X] T027 [US2] Run `pnpm check:tooling` (claude-hooks tests included) and the old-rule search from spec US2 over the constitution, CLAUDE.md, .claude/skills and tooling/README.md

---

## Phase 6: User Story 3 - Open pull requests stop needing exceptions (Priority: P2)

**Goal**: No exception list remains; PR 32 can drop its exception.

- [X] T028 [US3] `git fetch origin main` and check whether main gained a `ONE_OFF_EXCEPTIONS` entry (PR 32); if so, merge main in (no rebase), keep the deletion of tooling/src/contract-guard.ts, and rerun T020
- [X] T029 [US3] Tell the coordinator that spec 020 (PR 32) no longer needs a contract-guard exception once this merges

---

## Phase 7: Polish & cross-cutting

- [X] T030 Run quickstart.md steps 1 to 8 and record the results in specs/021-contract-changes-in-any-pr/quickstart-results.md
- [X] T031 Push (with the Supabase stack running for the database job), watch the PR's checks with the `watch-ci` skill until "CI summary" passes, and confirm the summary's contract notice lists exactly packages/contracts/tests/db-match.test.ts (the only contract-path file this PR changes)
- [X] T032 Update the PR 34 description: skills run, what changed, the new checks, and the reconciliation note for PR 32

---

## Dependencies & Execution Order

- Phase 1 → Phase 2 → Phase 3 (US4) → Phase 4 (US1) → Phase 5 (US2) → Phase 6 (US3) → Phase 7.
- US4 before US1 so enforcement is never absent between commits. US2 can run in parallel with US1 (different files) but its CLAUDE.md gate-list test depends on T016's registry change.
- Inside each phase, test tasks precede implementation tasks.

## Parallel Opportunities

- T002 alone in Phase 2.
- T004, T005, T006, T007, T008 (different files) together.
- T021 and T022 together.

## Implementation Strategy

1. MVP = US4 + US1: the guard is replaced by the checks. 2. US2 makes the written rules match. 3. US3 reconciles with PR 32. Commit after each phase with hooks on.

## Phase 8: Convergence

- [X] T033 Put the constitution's Sync Impact Report (2.0.0 -> 3.0.0, principle V redefined, files updated) in the PR 34 description, since /speckit-constitution removes it from the committed file per FR-005 (partial)
