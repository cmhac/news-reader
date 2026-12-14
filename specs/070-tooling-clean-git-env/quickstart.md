# Quickstart: verify tooling tests stay out of the real repo

1. `pnpm check:tooling` passes in an ordinary checkout.
2. In a throwaway clone: `git worktree add ../wt -b scratch`, then in `../wt` set `export GIT_DIR=$(git rev-parse --git-dir) GIT_WORK_TREE=$PWD` and run `pnpm --filter tooling test`.
3. In the main clone run `git branch --list`, `git config core.bare` and `git config user.name`: no new branches, `false`, and your usual author.
4. Remove the setup file entry from `tooling/vitest.config.ts` and rerun `tooling/tests/clean-git-env.test.ts`: it fails. Restore it: it passes.
