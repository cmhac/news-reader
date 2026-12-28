# Checking it

1. `pnpm --filter @news-reader/tooling exec vitest run tests/workflow-rules.test.ts` passes.
2. Remove one try from any job; the same command fails and names the job.
3. A temporary workflow on the pull request holds git's connection open on purpose: the first try is cut off at its cap, the second succeeds; with all tries held, the job fails. It is removed before the pull request is marked ready.
4. A normal run shows "try 1 of 3" green and the other entries skipped.
