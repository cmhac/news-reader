---

description: "Task list for QA report check ignores earlier specs' README edits"
---

# Tasks: QA report check ignores earlier specs' README edits

**Input**: Design documents from `/specs/067-qa-report-readme-edits/`

**Prerequisites**: plan.md, spec.md, research.md, quickstart.md

**Tests**: Required (constitution VI): tests first, 100% changed-line coverage.

## Phase 1: Foundational (shared helper)

- [x] T001 [P] Write failing tests for `isSpecRootReadme` and `withoutSpecReadmes` in tooling/tests/spec-paths.test.ts (root README yes; `design/README.md`, `spec.md`, non-spec paths no)
- [x] T002 Create tooling/src/spec-paths.ts exporting the two helpers using `^specs/\d{3,}-[^/]+/README\.md$`

## Phase 2: User Story 1 - Feature may update an earlier spec's README (P1)

**Independent Test**: `featureDir` without a feature file resolves the own folder when another folder's root README also changed.

- [x] T003 [US1] Add failing cases to tooling/tests/qa-report-main.test.ts: own folder + other README resolves; two real folders throws; single README-only folder resolves; two README-only folders throws; `design/README.md` of another folder still counts
- [x] T004 [US1] Update `featureDir` in tooling/src/qa-report.ts to filter with `withoutSpecReadmes`, falling back to all changed spec folders when none remain

## Phase 3: User Story 2 - One shared rule (P2)

**Independent Test**: both gates import the helper; existing spec-check tests still pass.

- [x] T005 [US2] Replace the inline README pattern in `checkBranchName` in tooling/src/spec-check.ts with `withoutSpecReadmes`
- [x] T006 [US2] Add a test in tooling/tests/spec-paths.test.ts or spec-check tests showing both gates ignore the same README path

## Phase 4: Polish

- [x] T007 Run `pnpm check:tooling`, `pnpm lint`, `pnpm typecheck`; fix findings
- [x] T008 Update CLAUDE.md only if its README sentence needs the new behaviour (qa-report mention); tick tasks, update spec README status

## Dependencies

T001 -> T002 -> T003 -> T004; T005 and T006 after T002. T007 and T008 last.
