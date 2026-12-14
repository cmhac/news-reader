# Quickstart: check the fix

1. `pnpm exec vitest run tooling/tests/qa-report-main.test.ts tooling/tests/spec-paths.test.ts tooling/tests/spec-check.test.ts` passes.
2. The new `featureDir` cases: own folder plus another folder's root README resolves to the own folder; two real feature folders still throw "exactly one specs/ folder"; README-only single folder resolves; `design/README.md` of another folder still counts.
3. `pnpm check:tooling` passes with the coverage floor and changed-line coverage.
4. `pnpm gate spec-check` passes.
