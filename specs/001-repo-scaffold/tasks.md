# Tasks: Repo scaffold

**Input**: [spec.md](spec.md), [plan.md](plan.md), [research.md](research.md), [data-model.md](data-model.md), [contracts/](contracts/), [quickstart.md](quickstart.md)

**Tests**: Required (constitution VI). Each implementation task is preceded by the test task that covers it, and the test is written and seen failing first.

Format: `- [ ] T### [P?] [US#?] description with file path`. Entity fields from data-model.md are cited as `data-model.md Entity.field`.

## Phase 1: Setup

- [x] T001 Create root workspace files: `package.json` (packageManager `pnpm@12.26.0`, engines node 22, scripts `gate`, `lint`, `typecheck`, `test`, `dev:web`, `record:ui`, `prepare`), `pnpm-workspace.yaml`, `.node-version`, `.python-version`, `.gitignore` additions (`.recordings/`, `coverage/`, `playwright-report/`, `test-results/`)
- [x] T002 Create `turbo.json` with `lint`, `typecheck`, `test`, `build` tasks and `--affected` friendly inputs
- [x] T003 [P] Create `tsconfig.base.json`, `eslint.config.js`, `prettier.config.js`, `.prettierignore`
- [x] T004 [P] Create `pyproject.toml` (uv workspace, ruff and mypy config, pytest and coverage config) and `packages/py-smoke/` with `pyproject.toml`, `src/py_smoke/__init__.py` (one small pure function), `tests/test_smoke.py`
- [x] T005 Create `tooling/package.json`, `tooling/tsconfig.json`, `tooling/vitest.config.ts` (v8 coverage, excludes generated and config files), install dependencies at pinned exact versions from research.md, commit `pnpm-lock.yaml` and `uv.lock`
- [x] T006 [P] Add empty `packages/.gitkeep` and `services/.gitkeep`

## Phase 2: Foundational (blocks all stories)

- [x] T007 [P] Write failing tests for scope loading and glob matching in `tooling/tests/scopes.test.ts` (data-model.md Scope.name, Scope.paths, Scope.all, Scope.also; the `also` rule for contracts and `packages/py-smoke/**` in workers)
- [x] T008 Implement `tooling/src/scopes.ts` and write `tooling/scopes.yaml` per contracts/file-formats.md
- [x] T009 [P] Write failing tests for the failure message formatter in `tooling/tests/message.test.ts` (data-model.md GateFailure.reproduce, GateFailure.fix, GateFailure.doNot, GateFailure.askChris all present and non-empty)
- [x] T010 Implement `tooling/src/message.ts`
- [x] T011 [P] Write failing tests for changed-file resolution in `tooling/tests/changed-files.test.ts` using temp git repos: staged, pushed range, no-upstream fallback to merge base with main
- [x] T012 Implement `tooling/src/changed-files.ts`
- [x] T013 Implement the `gate` dispatcher `tooling/src/gate.ts` with exit codes 0, 1, 2 from contracts/gate-cli.md, with tests in `tooling/tests/gate.test.ts` (write test first)

## Phase 3: User Story 1 - Fresh clone installs and runs (P1)

**Goal**: install, lint, typecheck, test, dev server, Vercel build.
**Independent test**: quickstart.md steps 1 to 4.

- [x] T014 [US1] Write failing Vitest tests for the placeholder pages in `apps/client/src/pages/*.test.tsx` (feed, article, settings, sign-in render their headings)
- [x] T015 [US1] Create `apps/client` Ionic React app on Vite: `package.json`, `vite.config.ts` (fixed port with `strictPort`), `index.html`, `src/main.tsx`, `src/App.tsx`, `src/pages/{Feed,Article,Settings,SignIn}.tsx` on fixture data in `src/fixtures/items.ts`, `?mode=eink` class toggle
- [x] T016 [US1] Add `apps/client/vitest.config.ts` and per-package scripts; wire root `dev:web`, `build`, `lint`, `typecheck`, `test` through Turborepo
- [x] T017 [P] [US1] Write a test in `tooling/tests/workspace.test.ts` asserting no `AGENTS.md`, `packageManager` pinned, `apps/client` builds config present, no token patterns in tracked files (FR-017, FR-019)
- [x] T017b [P] [US1] Write a test in `tooling/tests/install.test.ts` that the `prepare` script fails loudly when lefthook cannot install (spec edge case: no unprotected commits)
- [x] T018 [US1] Verify `pnpm install`, `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm --filter client build`, a second `pnpm dev:web` failing on the busy port

## Phase 4: User Story 2 - One definition of what changed (P1)

**Goal**: scopes.yaml drives hook globs; drift check.
**Independent test**: edit a glob, drift check fails.

- [x] T019 [US2] Write failing tests in `tooling/tests/lefthook-gen.test.ts` (generated region matches scopes; `--check` fails on drift; tooling scope selects all scopes; no-match message)
- [x] T020 [US2] Implement `tooling/src/lefthook-gen.ts` and create `lefthook.yml` with a generated fenced region
- [x] T021 [US2] Add `gate scopes` command output tests and implementation (`tooling/src/scopes.ts` CLI entry)

## Phase 5: User Story 3 - Fast checks on commit (P1)

**Goal**: pre-commit runs only changed scopes with coverage rules.
**Independent test**: staged errors are each rejected with a four-part message.

- [x] T022 [P] [US3] Write failing tests in `tooling/tests/coverage-floor.test.ts` (data-model.md CoverageFloor floor of 90 for lines, branches, functions; ratchet only raises; missing report exits 2; empty package with no sources exempt)
- [x] T023 [US3] Implement `tooling/src/coverage-floor.ts` and create `tooling/coverage-floors.json` with initial 90 for every package
- [x] T024 [P] [US3] Write failing tests in `tooling/tests/diff-coverage.test.ts` (changed lines uncovered fail; generated and config files excluded; lcov and coverage.py XML inputs)
- [x] T025 [US3] Implement `tooling/src/diff-coverage.ts` (TypeScript lcov; Python through `diff-cover`)
- [x] T026 [US3] Add the pre-commit block in `lefthook.yml`: Prettier, ESLint, `tsc`, Vitest with coverage, ruff format, ruff check, mypy, pytest-cov, lefthook drift check, spec check, each scoped by generated globs and each wrapped so failures print through `message.ts`
- [x] T027 [US3] Write a test in `tooling/tests/hooks-config.test.ts` that parses `lefthook.yml` and asserts each pre-commit job exists, uses `scopes`-generated globs, and routes failures through the formatter (SC-005)
- [x] T028 [US3] Smoke-run the hook in a temp clone: stage a bad format, a type error, a failing test; confirm each is rejected

## Phase 6: User Story 5 - Claude Code hook rules mirrored in Lefthook (P1)

**Goal**: cloud threads get the same enforcement locally.
**Independent test**: a stale QA report and a non-fast-forward push to main are rejected.

- [x] T029 [P] [US5] Write failing tests in `tooling/tests/push-guard.test.ts` using a real temp repo and a bare remote: fast-forward main passes, rewrite of main rejected, branch pushes ignored, empty stdin handled
- [x] T030 [US5] Implement `tooling/src/push-guard.ts`; prove Lefthook `use_stdin` passes ref lines; if it does not, implement the `@{push}` fallback and record the finding in `research.md`
- [x] T031 [P] [US5] Write failing tests in `tooling/tests/qa-report.test.ts` (data-model.md VisualQaReport.hash computed over changed frontend files, missing report fails, stale hash fails, any later edit makes it stale)
- [x] T032 [US5] Implement `tooling/src/qa-report.ts` with `--write` and `--check`
- [x] T033 [P] [US5] Write failing tests in `tooling/tests/feature-context.test.ts`
- [x] T034 [US5] Implement `tooling/src/feature-context.ts` (reads `.specify/feature.json`, `gh api` for checks status, degrades gracefully offline)
- [x] T035 [US5] Update `CLAUDE.md`: commands, gate behaviour, run `pnpm gate feature-context` first, plain-words rules for `--no-verify`, disabling Lefthook and `gh pr merge` (not enforceable by git hooks), pointer to the plan's mapping table

## Phase 7: User Story 4 - Browser checks on push (P2)

**Goal**: Snug, axe, Playwright, recording, QA report on push.
**Independent test**: an overlap fails Snug; no recording fails the check.

- [x] T036 [US4] Capture a real Snug 0.3.0 YAML sample against the running client into `tooling/tests/fixtures/snug-sample.yaml`; note format in `research.md`
- [x] T037 [P] [US4] Write failing tests in `tooling/tests/snug-wrapper.test.ts` (errors not in baseline fail; baselined errors pass; warnings printed not failing; missing browser exits 2; data-model.md SnugBaseline.route, SnugBaseline.width, SnugBaseline.rule, SnugBaseline.selector matching)
- [x] T038 [US4] Implement `tooling/src/snug-wrapper.ts`, `tooling/src/routes.ts` (feed, article, settings, sign-in, each normal and eink, at desktop and phone widths), `tooling/snug/baseline.yaml` empty
- [x] T039 [US4] Add Playwright config `apps/client/playwright.config.ts` (webServer runs `pnpm dev:web`, desktop and phone projects, Chromium plus a WebKit phone project), `apps/client/tests/ui/layout.spec.ts`, `apps/client/tests/ui/a11y.spec.ts` (axe, errors block), `apps/client/tests/e2e/navigation.spec.ts`
- [x] T040 [P] [US4] Write failing tests in `tooling/tests/recording-check.test.ts` (data-model.md RecordingManifest.commit must equal HEAD; missing manifest fails; rebased commit fails)
- [x] T041 [US4] Implement `tooling/src/recording-check.ts` and `tooling/src/record-ui.ts` (`pnpm record:ui`: Playwright `recordVideo`, ffmpeg MP4, split under 10 MB, manifest; ffmpeg missing exits 2 with install hint) with tests for splitting and manifest in `tooling/tests/record-ui.test.ts` written first
- [x] T042 [US4] Add the pre-push block to `lefthook.yml`: push-guard (`use_stdin`), Snug, axe and Playwright suites, recording check, QA report check, database checks skipped with notice when `supabase/` is absent, closing "watch the pull request's checks" message
- [x] T043 [US4] Extend `tooling/tests/hooks-config.test.ts` for the pre-push jobs

## Phase 8: User Story 7 - Spec template (P3)

- [x] T044 [P] [US7] Write failing tests in `tooling/tests/spec-check.test.ts` (UI impact field present with none, minor or significant; significant requires `design/README.md`)
- [x] T045 [US7] Implement `tooling/src/spec-check.ts`; add the UI impact field and `design/` convention to `.specify/templates/spec-template.md`; give spec 001 its own UI impact line (`minor`) so the check passes on itself

## Phase 9: User Story 6 - Broken-change self-test (P2)

- [x] T046 [US6] Write failing `tooling/tests/selftest.test.ts` expecting nine rejected examples (formatting, types, failing test, low coverage, layout overlap, axe violation, missing recording, stale QA report, force-push to main)
- [x] T047 [US6] Implement `tooling/src/selftest.ts` using temp clones and fixtures in `tooling/tests/fixtures/broken/`; make it run all nine

## Phase 10: Polish

- [x] T048 Write `tooling/README.md` (commands, how to reproduce each gate, what is not enforceable)
- [x] T049 Run every command in quickstart.md and record results in `specs/001-repo-scaffold/quickstart.md` notes
- [x] T049b Bootstrap this PR through its own gates: after a manual visual review of screenshots of the placeholder routes in light, dark and e-ink (the visual-qa skill ships later), write the report with `pnpm gate qa-report --write`; commit it under `specs/001-repo-scaffold/visual-qa/report.json`
- [x] T050 Run the full gate suite on this branch's own commits; confirm coverage floors and 100% on changed lines
- [ ] T051 Run `pnpm record:ui` and post the clips to the PR if `gh` supports attach; otherwise state the gap in the PR
- [ ] T052 Update project memory with findings (use_stdin, Snug format, identity, versions)

## Dependencies

Phase 1 then Phase 2, which block everything. After Phase 2: US1 (Phase 3) first because the client is needed by US4. US2 (Phase 4) before US3 (Phase 5) because hooks read generated globs. US5 and US4 depend on US2. US7 and US6 last (US6 needs every gate).

## Parallel examples

- After Phase 2: T022, T024, T029, T031, T033 are independent test files and can be written together.
- T037, T040, T044 are independent.

## Implementation strategy

MVP is Phases 1 to 5 (install, scopes, pre-commit). Then the push gates, spec template and self-test. Commit after each phase and push so the draft PR shows progress.

## Phase 11: Convergence

- [x] T053 HIGH Confirmed: Vercel `news-reader-dev` preview of `apps/client` is READY on b7f884e (two fixes pushed: pnpm 12 puppeteer build block, `apps/client/vercel.json` output dir) per SC-006 and US1/AC3 (partial)
- [x] T054 HIGH Replace the hard-coded client and py-smoke checks in `lefthook.yml` and root scripts with discovery (`pnpm gate packages`), so a new package under `apps/`, `packages/` or `services/` needs no root config change, per SC-008 (partial). Done in `tooling/src/packages.ts`
- [ ] T055 MEDIUM Post the 16 `pnpm record:ui` clips on PR #3: `gh pr comment --attach` needs gh 2.99 and this environment has 2.89 and refuses `gh pr` porcelain, so Chris or a session with gh 2.99 must attach `.recordings/*.mp4`, per constitution VII (missing)
- [ ] T056 MEDIUM Reduce `v8 ignore` glue (diff-coverage, snug-wrapper, record-ui, feature-context `main` bodies) by injecting dependencies and testing them, per constitution VI "never weaken coverage" (partial)
- [ ] T057 LOW Python coverage has no function metric (coverage.py), so the 90% floor covers lines and branches only, per FR-008 (partial; documented in `tooling/README.md`)
