---

description: "Task list for spec 046: stop Vercel preview deployments"
---

# Tasks: Stop Vercel preview deployments

**Input**: Design documents from `/specs/046-vercel-no-previews/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, quickstart.md

**Tests**: Required by the constitution (VI): the gate rule's tests come before the code.

## Format: `[ID] [P?] [Story] Description`

## Phase 1: Setup

- [x] T001 Turn on "preview deployments disabled" for news-reader-dev through the Vercel connector and confirm a branch push creates no deployment (done Dec 11; research R2)

## Phase 2: Foundational

None.

## Phase 3: User Story 1 - Pushing a branch never deploys (P1)

**Goal**: the dev project's no-previews setting is recorded and checked.

**Independent Test**: `pnpm gate deploy-config` passes; the tests fail each broken record.

- [x] T002 [US1] Write failing tests for the dev record rules (missing file, previews on, production branch not `main`, root directory not `apps/client`, no Git repository, note without previews) per data-model.md `vercel-dev.project.json` fields `rootDirectory`, `gitRepository`, `productionBranch`, `previewDeploymentsDisabled`, `note`, in tooling/tests/deploy/deploy-config.test.ts
- [x] T003 [US1] Add `deploy/vercel-dev.project.json` with the fields in data-model.md (`name`, `rootDirectory`, `gitRepository`, `productionBranch`, `previewDeploymentsDisabled`, `note`)
- [x] T004 [US1] Extend `checkVercel` (or add `checkVercelDev`) in tooling/src/deploy/deploy-config.ts to read `deploy/vercel-dev.project.json` and enforce the data-model.md rules, with failure messages naming each rule; keep the existing `apps/client/vercel.json` rule
- [x] T005 [P] [US1] Update the note in deploy/vercel-prod.project.json to point to deploy/vercel-dev.project.json for how previews are off (FR-004)

## Phase 4: User Story 2 - Pull requests merge without a Vercel check (P1)

**Independent Test**: the setup guide lists "CI summary" as the only required check.

- [x] T006 [US2] Add a "Required checks on main" and "Vercel dev project settings" section to docs/setup/manual-setup.md: CI summary only, Vercel removed Dec 11 and why, how to check previews are off, and how to check and clear the temporary Ignored Build Step (outside the generated table)

## Phase 5: User Story 3 - Agents are told not to wait for or start deployments (P2)

- [x] T007 [P] [US3] Amend the hosting line in .specify/memory/constitution.md (dev deploys only from `main`, no preview deployments, agents never start Vercel deployments by hand), raise the version (minor) and amendment date
- [x] T008 [P] [US3] Add the rule to CLAUDE.md: CI summary is the only required check, branch pushes do not deploy, never start a Vercel deployment by hand through any tool
- [x] T009 [US3] Search outside specs/ for text telling agents to wait for, trigger or open a Vercel preview and fix any found (FR-008)

## Phase 6: Polish

- [x] T010 Run `pnpm gate deploy-config`, the tooling tests with coverage and `pnpm gate spec-check`; fix failures
- [ ] T011 Run /speckit-converge until converged, then tick tasks, set the README status, and push once; watch CI until CI summary passes

## Dependencies

T002 before T004; T003 before T004 passes. T005 to T008 are independent. T009 after T006 to T008. T010 and T011 last.

## Parallel example

T005, T007 and T008 touch different files and can be done together.

## Implementation strategy

US1 is the MVP (the setting is already live; this records and checks it). US2 and US3 are documentation and ship in the same pull request.
