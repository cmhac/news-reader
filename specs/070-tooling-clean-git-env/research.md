# Research: Tooling tests never touch the real repository

## Decision 1: Scrub `process.env` once per test worker

- **Decision**: a Vitest `setupFiles` entry deletes the redirecting variables from `process.env` before each test file runs. Child processes (`execFileSync('git', ...)`, and code under test such as the push guard) inherit the clean environment.
- **Rationale**: it covers every existing and future test and the code under test with no edit to each call site, which is the spec's requirement that a new test is safe without remembering a rule.
- **Alternatives considered**: (a) pass `env: cleanGitEnv()` in every git call: misses code under test and new tests; (b) wrap `git` in a helper per test file: same gap; (c) a lint rule banning raw `execFileSync('git')`: slower to build and still misses code under test.

## Decision 2: Selftests scrub on entry

- **Decision**: `selftest.ts` and `ci-selftest.ts` run outside Vitest (`pnpm gate selftest`), so each calls the same `scrubGitEnv()` at the top of its entry function.
- **Rationale**: same list, no duplicate.

## Decision 3: Variable list

- **Decision**: `GIT_DIR`, `GIT_WORK_TREE`, `GIT_INDEX_FILE`, `GIT_COMMON_DIR`, `GIT_OBJECT_DIRECTORY`, `GIT_PREFIX` (spec FR-003). Also drop `GIT_ALTERNATE_OBJECT_DIRECTORIES` and `GIT_NAMESPACE` only if the implementation finds them set by hooks; otherwise leave the list to the spec.
- **Rationale**: the issue lists these; extra variables are not proven.

## Decision 4: How to prove it

- **Decision**: a regression test creates an "other" repository, then runs a git scenario in a temp folder with `GIT_DIR` set to the other repository, using the same pattern the existing tests use, and asserts the other repository's branches, heads, `core.bare` and author config are unchanged. A second test runs a real linked worktree with hook-style variables and asserts the shared repository is unchanged after a temp-repo scenario.
- **Rationale**: matches the spec's acceptance scenarios, and fails without the setup file (SC-003).
