---

description: "Task list for spec 070: tooling tests never touch the real repository"
---

# Tasks: Tooling tests never touch the real repository

**Input**: Design documents from `/specs/070-tooling-clean-git-env/`

**Prerequisites**: plan.md, spec.md, research.md, quickstart.md (no data model or contracts)

**Tests**: Required (constitution VI): tests come first and must fail before the fix.

## Format: `[ID] [P?] [Story] Description`

## Phase 1: Setup

- [ ] T001 Confirm no existing tooling test or selftest sets a `GIT_*` variable on purpose or needs the real repository: grep `tooling/` for `GIT_` and for `process.cwd()` git calls, and note findings in `specs/070-tooling-clean-git-env/research.md`

## Phase 2: Foundational

- [ ] T002 Create `tooling/src/clean-git-env.ts` exporting `GIT_REDIRECT_VARS` (`GIT_DIR`, `GIT_WORK_TREE`, `GIT_INDEX_FILE`, `GIT_COMMON_DIR`, `GIT_OBJECT_DIRECTORY`, `GIT_PREFIX`), `cleanGitEnv(env)` (returns a copy without them) and `scrubGitEnv()` (deletes them from `process.env`)

## Phase 3: User Story 1 - Committing from a worktree leaves the repo alone (P1)

**Goal**: temp-repo tests and both selftests never reach the real repository.

**Independent Test**: with hook-style variables set in a linked worktree, run the tooling tests and compare the shared repo's branches, heads, `core.bare` and author before and after.

- [ ] T003 [US1] Write `tooling/tests/clean-git-env.test.ts` first: (a) unit tests for `cleanGitEnv` and `scrubGitEnv`; (b) with `GIT_DIR` pointing at an "other" repo, run the push-guard style temp-repo scenario in a temp folder and assert the other repo's branches, heads, `core.bare`, `user.name` and `user.email` are unchanged; (c) a real linked worktree with hook-style variables set, same assertions on the shared repo. Run it and confirm (b) and (c) fail without the fix
- [ ] T004 [US1] Create `tooling/tests/setup-clean-git-env.ts` calling `scrubGitEnv()` and add `setupFiles: ['tests/setup-clean-git-env.ts']` to `tooling/vitest.config.ts`
- [ ] T005 [P] [US1] Call `scrubGitEnv()` at the entry of the selftest runner in `tooling/src/selftest.ts`
- [ ] T006 [P] [US1] Call `scrubGitEnv()` at the entry of the selftest runner in `tooling/src/ci-selftest.ts`
- [ ] T007 [US1] Run `tooling/tests/clean-git-env.test.ts` and the full tooling suite (`pnpm check:tooling`); confirm T003 now passes and nothing else changed

## Phase 4: User Story 2 - A regression test keeps it fixed (P1)

**Goal**: a new test that calls git directly is safe automatically, and removing the protection fails a test.

**Independent Test**: delete the setup-file entry; the regression test fails; restore it; it passes.

- [ ] T008 [US2] In `tooling/tests/clean-git-env.test.ts`, add a test that a test written with raw `execFileSync('git', ...)` and no helper sees none of the variables (asserts `process.env` has none of `GIT_REDIRECT_VARS` inside a test)
- [ ] T009 [US2] Verify per `quickstart.md` step 4 that removing the `setupFiles` entry makes T003(b), T003(c) and T008 fail, then restore it

## Phase 5: Polish

- [ ] T010 Search `CLAUDE.md`, `docs/`, `tooling/README.md` and `.claude/skills/` for the "don't commit from a worktree" workaround and remove or soften it (FR-007); update `tooling/README.md` with a short note on `clean-git-env.ts`
- [ ] T011 Run `pnpm check:tooling` (coverage floor, 100% on changed lines) and the quickstart steps 1 to 3 from a real linked worktree

## Dependencies

T001 → T002 → T003 → T004 → T005, T006 (parallel) → T007 → T008 → T009 → T010 → T011.

## Implementation strategy

Tests first (T003), then the fix (T004 to T006), then prove protection (T008 to T009). Everything is one small pull request; MVP is User Story 1.
