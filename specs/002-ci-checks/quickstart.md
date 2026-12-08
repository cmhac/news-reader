# Quickstart: prove CI checks works

Prerequisites: `corepack enable && pnpm install`, this branch, and a GitHub token for `gh api` reads.

1. **Unit level**: `pnpm check:tooling` passes (tests, 90% floor, 100% changed lines).
2. **Hooks vs CI agree**: `pnpm gate ci-filters --check` and `pnpm gate lefthook --check` both pass; edit `scopes.yaml`, forget to regenerate, both fail.
3. **Selftest**: `pnpm gate selftest` shows every old case plus the new CI cases rejected (lowered floor, hand-edited filter file, summary with a cancelled job, rewritten main, merge with red summary).
4. **Skipped hook shows red**: on a scratch branch commit a failing test with `--no-verify`, open a draft PR; the "CI summary" check is red and names the failed gate with its reproduce command.
5. **Scoped run**: a specs-only draft PR finishes in under 5 minutes and the summary lists frontend and workers as skipped for "no change in scope".
6. **Pre-push scoping**: push a new branch with only a specs change; no Snug or Playwright job starts.
7. **Main integrity**: in a scratch copy of the repo force-push `main`; an issue labelled `main-integrity` appears within 5 minutes.
8. **Merge audit**: merge a scratch PR with a green summary (comment only), then one merged with the summary red (comment and issue).
9. **CODEOWNERS**: a scratch PR touching `tooling/coverage-floors.json` lists the owner as requested reviewer.
