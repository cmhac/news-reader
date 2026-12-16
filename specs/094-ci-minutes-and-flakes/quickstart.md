# Quickstart: Cut CI minutes and CI flakes

1. Tooling tests: `pnpm --filter tooling test` (or `pnpm check:tooling`): includes `ci-reuse`, `ci-summary` and workflow-rules tests.
2. Feed tests: `pnpm --filter client test -- src/pages/Feed.test.tsx` repeated 50 times, once under CPU load (`stress`-style loop), none fails.
3. Unit suite with the shared environment: `pnpm --filter client test` three times, all pass, coverage unchanged.
4. Ready run: on this pull request, after the full draft run is green, mark it ready; the new CI run has only "Which scopes changed", "Frontend gates" (early stage only) and "CI summary", and the summary lists the other scopes as skipped.
5. New commit afterwards: the run has every job, including three Playwright shards.
