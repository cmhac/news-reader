---
description: 'Task list for spec 036 Codespaces dev container and prebuilds'
---

# Tasks: Codespaces dev container and prebuilds

**Input**: Design documents from `specs/036-codespaces-devcontainer/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/devcontainer-gate.md, quickstart.md

**Tests**: Required (constitution VI, spec FR-011). Gate tests are written before the gate.

## Format: `[ID] [P?] [Story] Description`

## Phase 1: Setup

- [X] T001 Add `.devcontainer/**`, `.node-version` and `.python-version` to the `tooling` scope in tooling/scopes.yaml, then regenerate lefthook.yml and .github/generated/paths-filter.yml with `pnpm gate lefthook --write` and `pnpm gate ci-filters --write`

## Phase 2: Foundational (the gate)

- [X] T002 Write failing tests in tooling/tests/devcontainer.test.ts with fixtures in tooling/tests/fixtures/devcontainer/ (one good repo layout, one broken copy per rule) covering every rule in data-model.md (Dev container configuration and Dockerfile fields) and the exit codes in contracts/devcontainer-gate.md, plus one test that runs the gate on the real repo root
- [X] T003 Implement tooling/src/devcontainer.ts (JSONC parse, rules from data-model.md `Dev container configuration.*` and `Dockerfile.*`, messages naming file, problem and fix, secret check reusing `scanText` from tooling/src/deploy/secrets-scan.ts) and register `devcontainer` in tooling/src/gate.ts; tests from T002 pass with 100% changed-line coverage

## Phase 3: User Story 1 - Open a ready codespace (P1)

**Goal**: A codespace where lint, typecheck, tests, the dev server and hooked commits work.

**Independent Test**: quickstart.md steps 3 and 4 (tool versions, hooks, lint, typecheck, test, dev server).

- [X] T004 [US1] Write .devcontainer/Dockerfile per data-model.md `Dockerfile.SUPABASE_CLI_VERSION`, `Dockerfile.uv`, `Dockerfile.ffmpeg` (base `mcr.microsoft.com/devcontainers/base:ubuntu-24.04`)
- [X] T005 [US1] Write .devcontainer/devcontainer.json per data-model.md `Dev container configuration.*` (features incl. node, python, docker-in-docker, github-cli, claude-code; ports with labels; hostRequirements; VS Code extensions for ESLint, Prettier, Python/ruff), commands inline (research.md R1)
- [X] T006 [US1] Run `pnpm gate devcontainer` and the tooling tests on the real config; fix until green

## Phase 4: User Story 2 - Fast start through prebuilds (P1)

**Goal**: Slow steps at prebuild time; a fast, idempotent create step.

**Independent Test**: quickstart.md step 5 (re-run postCreateCommand, time it).

- [X] T007 [US2] Split lifecycle commands per research.md R2 in .devcontainer/devcontainer.json (`onCreateCommand`: corepack, install, Chromium; `updateContentCommand`: install; `postCreateCommand`: install + hook check that fails loudly)
- [X] T008 [US2] Build the container with the Dev Containers CLI and run quickstart.md steps 3 to 5; record the results (versions, timings) in specs/036-codespaces-devcontainer/quickstart.md under "Validation run"

## Phase 5: User Story 3 - Local database and UI checks (P2)

**Goal**: `supabase start` and the frontend pre-push checks work in the container.

**Independent Test**: quickstart.md step 4 (supabase start/stop, Playwright finds Chromium).

- [X] T009 [US3] In the built container run `supabase start`, `supabase db reset --local`, `supabase test db`, `supabase stop` and a Playwright UI spec; fix the config (Docker-in-Docker options, Chromium install) until they pass, and add the results to the validation run in quickstart.md

## Phase 6: User Story 4 - Turn on prebuilds from written steps (P2)

**Goal**: Chris turns on the prebuild from a page in docs/setup/.

**Independent Test**: The page covers every field of GitHub's "Set up prebuild" form with a recommended value (spec FR-009).

- [X] T010 [P] [US4] Write docs/setup/codespaces.md: opening a codespace, what is in it, prebuild steps with recommended values (main, devcontainer.json, On configuration change, one region, template history 1, failure email), how to tell a codespace used the prebuild, reading a failed prebuild, cost model incl. the 4-core tradeoff (FR-008), Claude Code sign-in, what is not in the container (native builds, FR-013), restarting Docker, keeping versions in step (the gate)
- [X] T011 [P] [US4] Update docs/setup/local-database.md (the codespace already has Docker and the CLI) and CLAUDE.md ("Start here" note for codespaces; `devcontainer` in the gate list)
- [X] T012 [P] [US4] Add the `devcontainer` gate to tooling/README.md

## Phase 7: Polish

- [ ] T013 Run `pnpm check:tooling`, `pnpm lint`, `pnpm typecheck`; push (pre-push hooks with Docker and the Supabase CLI running); watch CI until CI summary passes on the head (watch-ci skill)
- [ ] T014 Update issue #66 with the PR link and Chris's manual prebuild steps; update the PR description with the skills run

## Dependencies

- T001 → T002 → T003 → T004/T005 → T006 → T007 → T008 → T009.
- T010, T011, T012 can run any time after T005 (they describe the final config).
- T013 after all; T014 after T013.

## Parallel examples

- T010, T011 and T012 touch different files and can be written together.

## Implementation strategy

MVP is US1 plus the gate (T001 to T006). US2 is a small change to the same file but needs the real build to prove. US3 and US4 follow; all ship in one pull request.

## Phase 8: Convergence

- [X] T015 Record the `containerEnv.UV_LINK_MODE=copy` setting and its reason (uv cache and workspace on different disks; silences uv's hardlink fallback warning) in specs/036-codespaces-devcontainer/research.md per plan: research decisions (unrequested)
