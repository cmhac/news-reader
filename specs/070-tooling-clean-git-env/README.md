# Tooling tests that stay out of the real repository

## In short

Some of the project's own checks build throwaway git repositories to test against. This makes sure they can never accidentally write into the real repository, even when run from a linked git worktree (a second checkout of the same repository).

## What problem this solves

When you commit from a linked worktree, git runs the commit hooks with environment variables that point at the shared repository. The checks that build throwaway repositories inherited those variables, so their "make a test commit" commands landed in the real repository instead. On Dec 12 this put test commits on a feature branch, created stray branches, flagged the repository as bare and changed the local git author. It was repaired by hand, and the workaround has been "never commit from a worktree".

## What changes

One shared piece of test setup (a Vitest setup file, plus the same step at the start of the two selftests) strips those variables, so every test and selftest that makes a temporary repository (and the code it exercises) only ever sees its own temporary folder. A new test proves it: it points the variables at a different repository and checks that repository stays untouched. Nothing changes for people using the app.

## Where it fits

This is developer tooling: the tests under `tooling/` that run in the pre-commit hook and in GitHub's checks. It relates to the hook and check setup in [065-speed-up-checks](../065-speed-up-checks/) and [002-ci-checks](../002-ci-checks/).

## Status

Implemented, waiting for CI

## Links

- [Full specification](spec.md)
- [Plan](plan.md)
- [Earlier work: 065-speed-up-checks](../065-speed-up-checks/)
- [Earlier work: 002-ci-checks](../002-ci-checks/)
