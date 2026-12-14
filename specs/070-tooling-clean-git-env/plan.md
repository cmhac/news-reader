# Implementation Plan: Tooling tests never touch the real repository

**Branch**: `070-tooling-clean-git-env` | **Date**: 2026-12-14 | **Spec**: [spec.md](spec.md)

## Summary

Add one small module that knows which git environment variables redirect git (`GIT_DIR`, `GIT_WORK_TREE`, `GIT_INDEX_FILE`, `GIT_COMMON_DIR`, `GIT_OBJECT_DIRECTORY`, `GIT_PREFIX`) and can remove them. Apply it automatically to every tooling test run through a Vitest setup file, and call it at the start of the two selftests (which run outside Vitest). A regression test runs a temp-repo scenario with `GIT_DIR` pointing at another repository and checks that repository is untouched, plus a worktree-style test that simulates a hook environment.

## Technical Context

**Language/Version**: TypeScript on Node 22 (tooling package, run with tsx and Vitest 5)

**Primary Dependencies**: none new (`node:child_process`, `node:fs`, `node:os`)

**Storage**: N/A

**Testing**: Vitest in `tooling/` (`pnpm check:tooling`), coverage floor 90% per package and 100% on changed lines

**Target Platform**: Linux, macOS (local hooks and CI)

**Project Type**: internal tooling

**Performance Goals**: no measurable change to the tooling test time

**Constraints**: real git hooks must keep their variables; tests that set a variable on purpose must still be able to; no test is weakened

**Scale/Scope**: one new module, one Vitest setup file, two selftest entry points, one regression test file

## Constitution Check

- I Spec-driven: yes, spec 070 approved.
- V Contract: untouched (no schema or migration).
- VI Tests: tests first; regression test added; coverage floor unchanged.
- VII UI: none (UI impact none).
- X CI/hooks: no hook change; tooling tests still run in the pre-commit hook and CI.
- No violations; Complexity Tracking not needed.

Re-check after design: still passes.

## Project Structure

### Documentation (this feature)

```text
specs/070-tooling-clean-git-env/
├── spec.md
├── plan.md
├── research.md
├── quickstart.md
└── tasks.md
```

No data model or contracts: nothing here is persisted or exposed.

### Source Code

```text
tooling/
├── src/
│   ├── clean-git-env.ts        # GIT_REDIRECT_VARS, cleanGitEnv(env), scrubGitEnv()
│   ├── selftest.ts             # calls scrubGitEnv() on entry
│   └── ci-selftest.ts          # calls scrubGitEnv() on entry
├── tests/
│   ├── setup-clean-git-env.ts  # Vitest setup file: scrubGitEnv() before every test file
│   └── clean-git-env.test.ts   # regression tests (other repo untouched; worktree simulation)
└── vitest.config.ts            # setupFiles: ['tests/setup-clean-git-env.ts']
```

**Structure Decision**: a module in `tooling/src` so both Vitest and the selftests share one list; a Vitest `setupFiles` entry so new tests are covered with no per-test change.
