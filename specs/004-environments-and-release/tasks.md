# Tasks: Environments and release flow

**Input**: Design documents in `specs/004-environments-and-release/`
**Rules**: Tests before the code they cover (constitution VI). Every task that adds a script has its test task earlier. No secret values anywhere. Do not edit `.github/workflows/ci.yml`, `.claude/`, `CLAUDE.md`, `docs/experiments/`, `packages/contracts`, `supabase/migrations/*.sql`.
**Format**: `- [ ] T### [P?] [US?] Description with file path` (`[P]` = different files, no dependency on unfinished tasks)

## Phase 1: Setup

- [x] T001 Add `ajv` (pinned exact) to `tooling/package.json` and install; vendor Render's published schema to `tooling/tests/fixtures/render.schema.json` (source https://render.com/schema/render.yaml.json, note the fetch date in a sibling `render.schema.README.md`)
- [x] T002 [P] Add scope `deploy` to `tooling/scopes.yaml` (paths: `render.yaml`, `supabase/**`, `deploy/**`, `docs/setup/**`, `**/.env.example`, `.github/workflows/deploy-dev.yml`, `.github/workflows/release.yml`) and run `pnpm gate lefthook --write`; check the scope drift test still passes
- [x] T003 [P] Confirm `.gitignore` ignores `.env` and `.env.*` but not `.env.example` (write `tooling/tests/deploy/gitignore.test.ts` first, then fix `.gitignore` if needed)

## Phase 2: Foundational (blocks all stories)

- [x] T004 [P] Write tests for the required-env loader and validator in `tooling/tests/deploy/required-env.test.ts` (unique name per environment, allowed enums from `data-model.md` `Required variable`, every `example_in` file must list the name)
- [x] T005 Implement `tooling/src/deploy/required-env.ts` and create `deploy/required-env.yaml` with every variable in the plan's configuration table (names, kind, consumers, store, environments, phase, example_in, where, failure_if_missing); no values
- [x] T006 [P] Write tests for `deploy-plan` in `tooling/tests/deploy/plan.test.ts`: dev deploy with no migrations, with migrations, with and without `SUPABASE_ACCESS_TOKEN`, `SUPABASE_DB_PASSWORD_DEV` (the dev project ref `qsbqhqliqrcvonscupyd` is an identifier and is written in `deploy-dev.yml`, not a secret; the prod ref is a secret variable `SUPABASE_PROJECT_REF_PROD`); release with none, some and all prod names; output format per `contracts/file-formats.md`; reasons contain names only
- [x] T007 Implement `tooling/src/deploy/plan.ts` and register `deploy-plan` in `tooling/src/gate.ts` per `contracts/gate-cli.md`; update `tooling/README.md` table
- [x] T008 [P] Write tests for the secrets scanner in `tooling/tests/deploy/secrets-scan.test.ts` with planted fixtures under `tooling/tests/fixtures/secrets/` built at test time from fragments (so no real-looking token is committed): listed-name value, PEM block, token shapes from research R6, value in `.env.example`; negatives: empty value, `${VAR}` reference, `sync: false`, names only; assert output never contains the value
- [x] T009 Implement `tooling/src/deploy/secrets-scan.ts`, register `secrets` in `tooling/src/gate.ts`, add pre-commit entry (all staged files) in `tooling/lefthook.template.yml`, run `pnpm gate lefthook --write`; (the selftest keeps its nine examples from spec 001; the planted-secret cases are in `secrets-scan.test.ts` instead)

**Checkpoint**: gates `deploy-plan` and `secrets` work; required-env list exists.

## Phase 3: User Story 1 - Chris knows what to set by hand (P1)

**Independent test**: every variable in `deploy/required-env.yaml` appears on the manual-setup page with store, location and failure; no values.

- [x] T010 [P] [US1] Write tests for the manual-setup consistency check in `tooling/tests/deploy/deploy-config-docs.test.ts` (page lists exactly the names in `deploy/required-env.yaml`, grouped by phase, each row has store, where, consumer, failure_if_missing)
- [x] T011 [US1] Implement the docs part of `tooling/src/deploy/deploy-config.ts` and register `deploy-config` in `tooling/src/gate.ts`
- [x] T012 [US1] Write `docs/setup/manual-setup.md` by phase (0 to 4) with GitHub Actions secret names (`SUPABASE_ACCESS_TOKEN`, `SUPABASE_DB_PASSWORD_DEV`, and the prod set marked not needed yet), how to create each in the provider, and the statement that threads never ask for values in chat; add the `deploy` scope entry for `deploy-config` in `tooling/lefthook.template.yml`

## Phase 4: User Story 2 - Merging to main updates dev safely (P1)

**Independent test**: workflow logic with no migrations and no secrets exits green with a skip notice; with a migration and stubbed secrets it targets dev only.

- [x] T013 [P] [US2] Write structural tests for `.github/workflows/deploy-dev.yml` in `tooling/tests/deploy/workflow-deploy-dev.test.ts`: trigger only `push` to `main` plus `workflow_dispatch`; `concurrency` group with `cancel-in-progress: false`; `permissions: contents: read`; actions pinned; secrets only in step env of the steps that use them; no `echo` of a secret; never references prod secret names
- [x] T014 [US2] Create `.github/workflows/deploy-dev.yml`: preflight step runs `pnpm gate deploy-plan --workflow deploy-dev --github-output` using presence booleans; migrate job runs `supabase link` and `supabase db push` (flags confirmed with `--help` from the pinned CLI, record in `contracts/gate-cli.md`) only when `migrate=true`; writes `skipped: ...` to the job summary otherwise; when the push fails because the project is unreachable or paused, the failure message names the project `news-reader-dev` (spec edge case)
- [x] T015 [US2] Add the workflow rules to `tooling/src/deploy/deploy-config.ts` (pinned actions, permissions, trigger, secret scoping, no merge/approve/protection/secrets-write calls) so the structural tests run as a gate; extend `deploy-config` tests

## Phase 5: User Story 3 - Release tag is ready and inert (P1)

**Independent test**: stubbed plan with no prod secrets: all prod jobs skip; with all stubs: order is migrations, hooks, web; failure at any step stops later ones.

- [x] T016 [P] [US3] Write structural tests for `.github/workflows/release.yml` in `tooling/tests/deploy/workflow-release.test.ts`: trigger `push` tags `v*` only; job chain via `needs` (preflight, dev-check, migrate-prod, render-hooks, web-prod); each prod job's `if` depends on the preflight output and the previous job's `success`; `permissions` minimal (`actions: read` only on dev-check); secrets scoped to the step that uses them; no echo
- [x] T017 [P] [US3] Write tests in `tooling/tests/deploy/plan-release.test.ts` for ordering semantics: any `false` upstream makes downstream `false`; reasons name missing secret names (`SUPABASE_ACCESS_TOKEN_PROD`, `SUPABASE_DB_PASSWORD_PROD`, `SUPABASE_PROJECT_REF_PROD`, `RENDER_DEPLOY_HOOK_*`, `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID_PROD`)
- [x] T018 [US3] Create `.github/workflows/release.yml` per plan Research R2, R3, R5: dev-check via REST `actions/workflows/deploy-dev.yml/runs?head_sha=`; prod migrations; Render deploy hooks via `curl` with the URL from env and `--fail --silent` without printing it; Vercel `pull`, `build --prod`, `deploy --prebuilt --prod` with the CLI pinned
- [x] T019 [US3] Add the release rules to `tooling/src/deploy/deploy-config.ts` and its tests (job order, skip logic, hook URLs only read from env, never echoed)

## Phase 6: User Story 4 - Local database and env conventions (P2)

**Independent test**: config parses; seed loads where Docker exists; adding an unlisted name or a fake secret fails the gates.

- [x] T020 [P] [US4] Write tests in `tooling/tests/deploy/supabase-config.test.ts`: `supabase/config.jsonc` has, has `project_id`, seed path `./seed/*.sql`, `supabase/migrations` contains no `.sql` file, seed has no statements that create objects
- [x] T021 [US4] Create `supabase/config.jsonc` (from `supabase init` defaults, trimmed), `supabase/migrations/.gitkeep`, `supabase/seed/seed.sql` (comment only); document `supabase start` and `supabase db push --remote=qsbqhqliqrcvonscupyd` (CLI 3.5.0; no link step) in `docs/setup/local-database.md` (ref is an identifier, not a secret); if Docker exists in the thread, run `supabase start` once and record the result
- [x] T022 [P] [US4] Write tests in `tooling/tests/deploy/env-example.test.ts`: `deploy/env/client.env.example` and `services/.env.example` list only names (no `=value`), every name is in `deploy/required-env.yaml`, every `example_in` is satisfied
- [x] T023 [US4] Create `deploy/env/client.env.example` (`VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`) and `services/.env.example` (`DATABASE_URL`, `SUPABASE_SECRET_KEY`, `POLLER_USER_AGENT`, `POLLER_CONTACT`); implement the env-example part of `deploy-config`
- [x] T024 [US4] Run `pnpm gate secrets --all` over the repo and fix or justify every finding (no allowlist without Chris's review)

## Phase 7: User Story 5 - Render and Vercel config ready (P2)

**Independent test**: `render.yaml` validates against the vendored schema with no services; a sample added service block changes only its own lines; `apps/client/vercel.json` does not disable deployments.

- [x] T025 [P] [US5] Write tests in `tooling/tests/deploy/render-yaml.test.ts`: validates with ajv against `tooling/tests/fixtures/render.schema.json`; project `news-reader`, environments `dev` and `prod`, one env var group each, no services; adding a sample worker block (`news-dev`) leaves all other lines unchanged; service names without `-dev`/`-prod` suffix fail; a `sync: false`-less secret with a value fails; a service named for the wrong environment fails
- [x] T026 [US5] Create `render.yaml` and the render part of `deploy-config`
- [x] T027 [P] [US5] Write tests in `tooling/tests/deploy/vercel-config.test.ts`: `apps/client/vercel.json` has no `git.deploymentEnabled` set to false and no `github.enabled: false`; `deploy/vercel-prod.project.json` has `rootDirectory: apps/client`, no Git repository, and a note that the project is created in phase 4
- [x] T028 [US5] Create `deploy/vercel-prod.project.json`; add the vercel part of `deploy-config`

## Phase 8: Polish

- [x] T029 Update `deploy/required-env.yaml` and `docs/setup/manual-setup.md` for anything discovered in implementation; run `pnpm gate deploy-config` and `pnpm gate secrets --all`
- [x] T030 Run `pnpm lint`, `pnpm typecheck`, `pnpm test`; confirm coverage floors and 100% on changed lines; run `pnpm gate selftest`
- [ ] T031 Push, open nothing new (PR #4 exists), watch its checks until green; verify `deploy-dev` ran on the PR branch only if triggered (it must not), and note in the PR that the workflows' first real run is the first merge to `main`
- [ ] T032 Update project memory (`/channel_private/environments-and-release-feature.md`) with findings: Vercel shared-config deviation, Render schema URL, manual secrets list

## Dependencies

- Phase 1 then Phase 2; Phases 3 to 7 need Phase 2.
- US1 (T010-T012) needs T005. US2 needs T007. US3 needs T007 and T014's pattern. US4 needs T005 and T009. US5 needs T001.
- T015 and T019 edit the same file (`deploy-config.ts`): sequential. T011, T023, T026, T028 also: sequential in listed order.

## Parallel examples

- T004, T006, T008 together (three test files).
- T013 with T016 and T017; T020 with T022 and T025 and T027 (different test files).

## Implementation strategy

MVP is Phase 1, 2, and US1, US2: the dev flow and the secrets list. US3 follows (release), then US4 and US5. Each phase ends with its tests green and a commit with hooks on.
