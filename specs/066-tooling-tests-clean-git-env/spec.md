# Feature Specification: Tooling tests never touch the real repository

**Feature Branch**: `066-tooling-tests-clean-git-env`

**Created**: 2026-12-14

**Status**: Draft

**UI impact**: none

**Input**: User description: "Stop tooling tests from writing into the real repository when git hooks run from a linked git worktree" (GitHub issue 104).

## Background

On Dec 12, committing from a linked git worktree ran the pre-commit "tooling tests and coverage" job. Git hooks in a linked worktree run with `GIT_DIR` and related variables set. Tooling tests that build throwaway repositories in temporary folders (push guard, QA report on main, CI guards, main integrity, changed files, and the two selftests) run git commands that inherit those variables, so the commands acted on the real, shared repository instead of the temporary one.

What it did, locally only (nothing was pushed): test commits ("init", "base", "a", "b") landed on the feature branch, the branch pointer moved to a test commit, stray branches (`feature`, `other`, `pr`) appeared, the repository was flagged as bare, and the local git author became `t`. It was repaired by hand. Until this is fixed, the rule is "do not commit from a linked worktree", which parallel feature threads can break by accident.

## Clarifications

### Session 2026-12-14

- Q: How are future tests protected without every author remembering a rule? → A: The clean environment is applied automatically to every tooling test run (a shared setup), not only through a helper, so a new test that calls git directly is still safe. A regression test proves the setup works.
- Q: Does this change the real git hooks? → A: No. Hooks keep their variables; only test runs drop them.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Committing from a worktree leaves the repo alone (Priority: P1)

An agent or Chris commits from a linked git worktree. The pre-commit hook runs the tooling tests. When the commit finishes, the repository has exactly the commit that was asked for: no extra commits, no extra branches, no changed settings.

**Why this priority**: This is the bug. A test run that silently rewrites the real branch can lose or corrupt real work.

**Independent Test**: Create a linked worktree, run the tooling tests from inside it with the git environment variables a hook would set, then compare the shared repository's branches, commits, `core.bare` and author settings before and after. They must be identical.

**Acceptance Scenarios**:

1. **Given** a linked worktree with hook-style `GIT_DIR` and related variables set, **When** the full tooling test suite runs, **Then** the shared repository's branch list, branch heads, `core.bare`, and `user.name` and `user.email` are unchanged afterwards.
2. **Given** the same setup, **When** the two selftests run, **Then** the same holds.
3. **Given** an ordinary checkout (no worktree), **When** the tooling tests run, **Then** they pass exactly as before.

---

### User Story 2 - A regression test keeps it fixed (Priority: P1)

A future change adds a new test that builds a temporary repository. If that test could reach the real repository through inherited git variables, a check fails and says so, rather than the damage happening unnoticed.

**Why this priority**: The bug came from many separate tests each making the same mistake. Without a guard, the next test repeats it.

**Independent Test**: Run a temporary-repo helper with `GIT_DIR` pointing at a different repository; that other repository must be untouched, and the test fails if it is not.

**Acceptance Scenarios**:

1. **Given** `GIT_DIR` points at repository X, **When** the shared temporary-repo helper creates and commits in a temp folder, **Then** the commits exist only in the temp folder and X is unchanged.
2. **Given** a new test that calls git directly and never uses the shared helper, **When** it runs with hook-style variables set, **Then** it still sees a clean environment, because the clean-up is applied to the whole tooling test run.

### Edge Cases

- Variables other than `GIT_DIR` that redirect git: `GIT_WORK_TREE`, `GIT_INDEX_FILE`, `GIT_COMMON_DIR`, `GIT_OBJECT_DIRECTORY`, `GIT_PREFIX`.
- Code under test (for example the push guard) runs its own git commands; those must also see a clean environment inside tests.
- Tests that deliberately set a git variable for the case they check must still be able to.
- A test that needs the real repository (read only) must keep working.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Every tooling test and selftest that creates a temporary git repository MUST run its git commands, and the code under test's git commands, with the redirecting git variables removed from the environment.
- **FR-002**: The removal MUST be defined once and applied automatically to every tooling test run, so a new test is safe without copying a list or remembering a rule.
- **FR-003**: The variables removed MUST include `GIT_DIR`, `GIT_WORK_TREE`, `GIT_INDEX_FILE`, `GIT_COMMON_DIR`, `GIT_OBJECT_DIRECTORY` and `GIT_PREFIX`.
- **FR-004**: A regression test MUST prove that, with `GIT_DIR` pointing at another repository, the shared helper's commits stay in the temporary folder and the other repository is unchanged.
- **FR-005**: Running the tooling tests from a linked worktree MUST NOT change the shared repository's branches, commits, bare flag or author settings.
- **FR-006**: Existing tooling tests MUST keep passing unchanged in behaviour in an ordinary checkout and in CI, with coverage floors not lowered.
- **FR-007**: The "do not commit from a worktree" workaround, where it is written down, SHOULD be removed or softened once the fix is in.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: After a full tooling test run inside a linked worktree with hook-style variables, zero changes are found in the shared repository (branches, heads, bare flag, author).
- **SC-002**: 100% of the existing temp-repo tests and both selftests use the shared clean environment.
- **SC-003**: The regression test fails when the clean-environment step is removed, and passes when it is present.
- **SC-004**: No existing tooling test needs a weaker assertion, and the tooling coverage floor is unchanged.

## Assumptions

- Nothing here changes what any screen shows or what readers see; it is internal tooling only.
- Vitest is the tooling test runner, so one shared setup or helper can cover the tests; the plan will pick the exact mechanism.
- Variables are cleaned only inside tests and selftests, never in the real git hooks, which need them.
- Out of scope: other worktree problems (for example dependency installs per worktree).
