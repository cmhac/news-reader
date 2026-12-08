# Quickstart results: ci-checks

Run on Dec 8, 2026 by the feature thread, PR #6.

| Step | Result | Evidence |
| ---- | ------ | -------- |
| 1 Unit level | Passed | `pnpm check:tooling`: 549 tests, tooling coverage 100% statements, branches, functions and lines |
| 2 Hooks and CI agree | Passed | `ci-filters --check` and `lefthook --check` pass; the committed-filter test failed when `scopes.yaml` gained `deploy` until regenerated |
| 3 Selftest | Passed | 6 CI cases merged into `pnpm gate selftest` |
| 4 Skipped hook shows red (SC-001) | Not run on purpose | Needs a `--no-verify` commit, which agents must never make. CI did go red on real failures of this PR (for example run on a5cee34: every scope's job named its failed gate). **Chris: run step 4 yourself once.** |
| 5 Scoped run (SC-002) | Passed | See timings below |
| 6 Pre-push scoping | Passed | Verified in a scratch clone: a new branch with only a specs change started no Snug or Playwright job (the fix is `pnpm gate if-scope`) |
| 7 Main integrity | Not run | Needs a force-push to `main`; covered by unit tests and selftest. Run on the first real push to main. |
| 8 Merge audit | Not run | Needs a merged PR; agents never merge. First real merge (this PR) exercises it; check for the audit comment. |
| 9 CODEOWNERS | Not run | Needs a scratch PR touching a protected file; the codeowners test checks the file's rules. |

## Timings (SC-002), GitHub-hosted runners

- All scopes changed, warm caches, no frontend files edited (commit 351c12e): 4 min 2 s from start to green summary (frontend 2 min 9 s, database 3 min 22 s with the Supabase stack).
- Same, commit 4fa4a16: 3 min 54 s.
- Jobs that ran without the heavy scopes (spec, contract, worker, deploy, formatting): 18 to 33 s each.
- Cold cache numbers were not measured separately.
