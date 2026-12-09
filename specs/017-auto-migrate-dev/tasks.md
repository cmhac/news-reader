---

description: "Task list for dev deploy automation"
---

# Tasks: Dev deploy automation

**Input**: Design documents from `/specs/017-auto-migrate-dev/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/ (run-summary.md, secrets.md), quickstart.md

**Tests**: Required (constitution VI): tests are written first and fail before the code. Every gate takes an injected command runner so tests use fixtures of real CLI output, never the network. 100% coverage on new and changed lines.

**Organization**: grouped by user story. US1 is the MVP.

## Format: `[ID] [P?] [Story] Description`

## Phase 1: Setup

- [x] T001 Run the three spikes from research.md and record each answer in `specs/017-auto-migrate-dev/research.md` under "Spike results": (a) does `supabase config validate`/`config diff` accept a `remotes` block in `supabase/config.jsonc` with CLI 3.5.0; (b) does `db push --remote --password` work against dev with the pinned CLI (use `--dry-run` only); (c) which fields the Render API returns for a blueprint's last sync (use the Render MCP `list_blueprints`/`get_blueprint`, read-only). Result: (a) passed but `config push` would change 16 unmanaged settings, so T031 uses the Management API (see research.md spike results).
- [x] T002 [P] Add the three new secrets (`RENDER_API_KEY`, `GOOGLE_OAUTH_CLIENT_ID_DEV`, `GOOGLE_OAUTH_CLIENT_SECRET_DEV`) to `deploy/required-env.yaml` and update `SUPABASE_*` failure text ("fails the run"); run `pnpm gate deploy-config --write-docs` so `docs/setup/manual-setup.md` regenerates.
- [x] T003 [P] Add `supabase/migrations/**`, `supabase/config.jsonc`, `render.yaml` and `services/source-admin/seed/**` to the `deploy` scope in `tooling/scopes.yaml`; run `pnpm gate ci-filters --write` and `pnpm gate lefthook --write`.

## Phase 2: Foundational (blocks every story)

- [x] T004 [P] Write failing tests for the shared pieces in `tooling/tests/deploy/summary.test.ts` and `tooling/tests/deploy/runner.test.ts`: summary format per `contracts/run-summary.md` (applied, up to date, failed with fix, skipped with reason), rejection of any line containing a masked value, runner that records commands, redacts masked values from output and returns exit codes.
- [x] T005 Implement `tooling/src/deploy/summary.ts` and `tooling/src/deploy/runner.ts` (injectable runner, `::add-mask::` emission, redaction) until T004 passes.
- [x] T006 [P] Write failing tests in `tooling/tests/deploy/changes.test.ts` for the change-set: given a list of changed files, which of `migrations`, `render`, `seed`, `auth` apply (auth only when `supabase/config.jsonc` changed), plus the all-zeros `before` SHA case and `workflow_dispatch` forcing.
- [x] T007 Implement `tooling/src/deploy/changes.ts` and the `deploy-dev changes` subcommand skeleton in `tooling/src/deploy/dev-deploy.ts`, registered in `tooling/src/gate.ts`; reject target `prod` with a message (FR-020).
- [x] T008 Extend `tooling/src/deploy/plan.ts` and its test: a missing secret on a run with changes returns failure (not a skip) naming the secret; the prod rules are unchanged (FR-005).

**Checkpoint**: shared gate framework ready.

## Phase 3: User Story 1 - A merged migration reaches dev (Priority: P1) MVP

**Goal**: pushes to main that change migrations apply them to dev, with a clear summary.

**Independent Test**: with the secrets set, start the workflow by hand; dev history lists the 7 migrations; a second run says up to date.

- [x] T009 [P] [US1] Save real CLI outputs as fixtures in `tooling/tests/deploy/fixtures/` (db push dry-run with pending migrations, nothing pending, history mismatch, SQL error, auth failure), captured in T001 or written from the CLI docs and marked as such.
- [x] T010 [US1] Write failing tests in `tooling/tests/deploy/migrate.test.ts`: dry run parsed into a pending list; mismatch stops before push and prints the fix; push uses `--remote`, `--password`, `--yes`, never `--include-all`, `repair` or `reset`; password masked; failure summary names the failing migration and the redacted error; second run reports up to date; missing secret fails naming it.
- [x] T011 [US1] Implement `tooling/src/deploy/migrate.ts` and the `deploy-dev migrate` subcommand until T010 passes.
- [x] T012 [US1] Rewrite `.github/workflows/deploy-dev.yml`: `workflow_dispatch` input `target` (dev only), a `changes` job, a `migrate` job calling `pnpm gate deploy-dev migrate`, concurrency group `deploy-dev` with `cancel-in-progress: false`, all actions pinned to SHAs with version comments, Supabase CLI pinned, secrets passed as env only.
- [x] T013 [US1] Add a workflow lint test `tooling/tests/deploy/workflow.test.ts` that parses `deploy-dev.yml` and `ci.yml`: every `uses:` is a 40-char SHA, concurrency group present, every `secrets.X` name exists in `deploy/required-env.yaml` and every github-actions secret there is used (FR-009, FR-010).

**Checkpoint**: migrations path complete; verify with T040.

## Phase 4: User Story 2 - A pull request shows what it would apply (Priority: P2)

**Goal**: same-repo PRs that change migrations get a read-only preview inside CI's deploy scope.

**Independent Test**: PR adding a migration lists it as pending; PR editing an applied migration fails the preview; a fork PR skips with a notice.

- [x] T014 [P] [US2] Write failing tests in `tooling/tests/deploy/preview.test.ts`: only runs when migrations changed and secrets present; classifies edited-applied file, out-of-order timestamp and drift as failures with fix text; skip notice for fork or missing secrets exits 0; never invokes anything but `--dry-run`.
- [x] T015 [US2] Implement `tooling/src/deploy/preview.ts` and the `deploy-dev preview` subcommand until T014 passes.
- [x] T016 [US2] Add `.github/workflows/migration-preview.yml` (own check "Migration preview", pull_request only, no path filter, dev secrets only for same-repo branches; `ci.yml` may not use secrets) and a `checkPreviewWorkflow` rule in `tooling/src/deploy/deploy-config.ts` that it never applies anything (FR-008, FR-013). The Render validate (T023) stays in `ci.yml`.

## Phase 5: User Story 3 - Chris sets it up once (Priority: P2)

**Goal**: one accurate list of secrets and a verification path.

- [x] T017 [US3] Extend the `deploy-config` gate test in `tooling/tests/deploy/deploy-config.test.ts` to fail when a workflow secret is missing from `deploy/required-env.yaml`, the setup guide or the PR-description list (`specs/017-auto-migrate-dev/contracts/secrets.md`); implement in `tooling/src/deploy/deploy-config.ts`.
- [x] T018 [US3] Add a "Dev deploy automation" section to `docs/setup/manual-setup.md` source (the generator input in `tooling/src/deploy/deploy-config.ts`): the five secrets, Render Auto Sync linking steps, and the `quickstart.md` verification steps; regenerate with `pnpm gate deploy-config --write-docs`.

## Phase 6: User Story 4 - Prod can be added later (Priority: P3)

- [x] T019 [US4] Every gate takes a target (covered in `tooling/tests/deploy/core.test.ts` and `dev-deploy.test.ts`), reads the project ref and secret names from a per-target table in `tooling/src/deploy/targets.ts`, and that `release.yml`'s prod skip behaviour is unchanged; implement the table and wire `migrate`, `seed`, `auth` through it.

## Phase 7: User Story 5 - Render picks up blueprint changes (Priority: P2)

**Goal**: render.yaml changes sync to dev through Auto Sync; CI validates; a post-merge report names what happened.

**Independent Test**: PR with an invalid `render.yaml` fails validation; after merge, the run summary lists services and unset variable names.

- [x] T020 [P] [US5] Save Render API fixtures (blueprint with a successful sync, a failed sync, services with unset `sync:false` variables) in `tooling/tests/deploy/fixtures/render/` from the T001 spike.
- [x] T021 [US5] Write failing tests in `tooling/tests/deploy/render.test.ts`: validate step runs `render blueprints validate` and fails on non-zero; report lists created/changed/unchanged services and variable names (never values); failed sync fails the run with Render's reason; missing `RENDER_API_KEY` fails naming it; no Render call when `render.yaml` did not change.
- [x] T022 [US5] Implement `tooling/src/deploy/render.ts` (validate and report) and the `deploy-dev render` subcommand until T021 passes.
- [x] T023 [US5] Add a `render` job to `.github/workflows/deploy-dev.yml` (needs `changes`, installs the pinned Render CLI only for the validate step) and the validate step to the `deploy` scope in `tooling/src/ci-run.ts`.
- [x] T024 [US5] Document in `docs/setup/manual-setup.md` source that Auto Sync must be linked once in the Render dashboard (Blueprint path `render.yaml`, branch `main`, Auto Sync on). An agent must not create the link; T023 only adds the validate step and the report.

## Phase 8: User Story 6 - The source seed reaches dev (Priority: P2)

**Goal**: seed changes are applied after migrations, upsert-only.

**Independent Test**: dry run lists 25 sources added on first run, 0 on the second.

- [x] T025 [P] [US6] Save fixtures for `source-admin seed import --dry-run` output (adds, updates, nothing, validation error) in `tooling/tests/deploy/fixtures/seed/`, produced by running the real CLI offline where possible.
- [x] T026 [US6] Write failing tests in `tooling/tests/deploy/seed.test.ts`: offline validation first and nothing written when it fails; service key fetched from the Management API and masked before use; dry run then real import; any deletion in the plan refuses; no seed run when the seed file did not change; runs only after migrate succeeded or was skipped.
- [x] T027 [US6] Implement `tooling/src/deploy/seed.ts` and the `deploy-dev seed` subcommand until T026 passes; map the env names the `source-admin` CLI reads (`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`) in the gate only.
- [x] T028 [US6] Add a `seed` job to `.github/workflows/deploy-dev.yml` (`needs: [changes, migrate]`, `if: always() && needs.changes.outputs.seed == 'true' && needs.migrate.result != 'failure' && needs.migrate.result != 'cancelled'`), with the Python toolchain set up through the repo's `.github/actions/setup`.

## Phase 9: User Story 7 - Auth settings are code (Priority: P2)

**Goal**: dev's site URL, redirect URLs and Google provider are pushed from the repo; nothing outside auth is touched.

**Independent Test**: change a redirect URL in the dev block and run; the summary shows the diff and dev matches.

- [x] T029 [P] [US7] Save Management API `GET config/auth` fixtures (trimmed to the managed keys: matching, drifted site URL, Google disabled, secret null) in `tooling/tests/deploy/fixtures/auth/`.
- [x] T030 [US7] Write failing tests in `tooling/tests/deploy/auth.test.ts`: only keys declared in `remotes.dev.auth` are ever sent (a PATCH body test); no difference reports up to date without a PATCH; client id and secret masked and absent from summary; dashboard drift reported as overwritten; missing Google secret fails naming it.
- [x] T031 [US7] Implement `tooling/src/deploy/auth.ts` and the `deploy-dev auth` subcommand until T030 passes, using the Management API as decided by the T001 spike.
- [x] T032 [US7] Add the `remotes.dev` block (`project_id` qsbqhqliqrcvonscupyd; auth `site_url` = the dev app's stable Vercel address, `additional_redirect_urls` = that address plus `/sign-in` and `http://localhost:5173/sign-in` per the spec 015 runbook, manual linking on, Google enabled with `env(GOOGLE_OAUTH_CLIENT_ID_DEV)` and `env(GOOGLE_OAUTH_CLIENT_SECRET_DEV)` references) to `supabase/config.jsonc`; confirm `supabase config validate` passes and local `supabase start` still works.
- [x] T033 [US7] Add an `auth` job to `.github/workflows/deploy-dev.yml` (needs `changes`; passes the Google secrets as env under the names the config references; Supabase CLI pinned).

## Phase 10: Polish and verification

- [x] T034 Run `pnpm lint`, `pnpm typecheck`, `pnpm check:tooling`, `pnpm gate deploy-config`, `pnpm gate ci-filters --check`, `pnpm gate lefthook --check` and fix everything; coverage floor for tooling must not drop.
- [ ] T035 Push and watch the PR's checks until CI summary and Vercel are green (watch-ci skill); fix failures.
- [ ] T036 First real run (FR-012): needs Chris's secrets, and CLAUDE.md forbids applying migrations or SQL to a hosted project from a thread, so Chris (or an agent only with his explicit permission naming this run) starts "Deploy dev" by hand. Until the secrets are set, record in the PR that the run is waiting on them. After the run, check the dev migration history through the dev MCP (7 versions), run again for "up to date", and paste the evidence in the PR description. Do not merge.
- [ ] T037 Put the exact secret names, the Render linking step and the recommended later CI/CD steps (from the thread) in the PR description; keep the two attribution lines at the top.
- [x] T038 Run `/speckit-converge` and implement every task it adds until converged. (`/speckit-analyze` already ran before implementation; its fixes are in this file.)

## Dependencies and order

Setup (T001-T003) then Foundational (T004-T008) block everything. After that US1 (T009-T013) is the MVP; US2 depends on US1's migrate parsing; US5, US6, US7 each depend only on Foundational (US6 also on the `migrate` job existing in T012); US3 and US4 run after the gates they describe exist. Polish last.

Parallel: T002 and T003; fixtures tasks T009, T020, T025, T029; after Foundational, US5, US6 and US7 can run in parallel.

## Implementation strategy

MVP: Phases 1 to 3, then verify against dev. Then US2, US7, US6, US5 in that order (auth and seed unblock sign-in and the first real ingest sooner than Render). Commit after each story.

## Phase 11: Convergence

- [ ] T039 When verifying the first real run (T036), check that the dev migration history lists every file in `supabase/migrations/` on main at that time (12 after the 013 and 015 merges, not 7); dev has none applied as of Dec 9 per FR-012 (partial)

## Phase 12: Convergence (first real run)

- [x] T040 First manual Deploy dev run (Dec 9) failed in migrations: CLI 3.5.0 `db push --remote=<ref>` connects to the direct host over IPv6, which GitHub runners lack. Migrate and the preview now read the shared pooler from `GET /v1/projects/{ref}/config/database/pooler` and push to a session-mode (5432) pooler URL, with the database password when set, otherwise a temporary CLI login role (`POST /v1/projects/{ref}/cli/login-role`, read-only for previews), dropped afterwards; the URL and passwords are masked, per FR-001, FR-005, FR-008 (partial)
- [ ] T041 Re-run Deploy dev by hand after this merges; record applied migrations (all files in `supabase/migrations/`) and a second "up to date" run in the PR, per FR-012 (missing)
- [x] T042 Second manual run (Dec 9, 18:51 UTC): the token got 403 on `GET /v1/projects/{ref}/config/database/pooler`. The pooler host is public, so it now lives in the target (`poolerHost`) and migrations need only the Database (read-write) permission for the temporary login role, per FR-001 and FR-019 (partial)
