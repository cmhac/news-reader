# Quickstart: validating spec 065

1. `pnpm install`, then `pnpm gate lefthook --check` and `pnpm check:tooling` pass.
2. `grep -c "snug\|playwright" lefthook.yml` shows no pre-push Snug, Playwright, recording or QA report jobs; `pnpm gate ci-run --help`-style listing (`pnpm gate ci-run --scope frontend --stage early --base origin/main`) still runs the QA report and recording-link first.
3. Push a branch with a frontend change: the pre-push hook finishes in under 2 minutes with no Docker running.
4. Open a draft pull request with a stale report: CI shows the QA report as a warning and passes; mark ready: CI fails within about 3 minutes.
5. Merge main into a UI branch whose own files are untouched: `pnpm gate qa-report --check` still passes.
6. A tooling-only pull request skips Frontend gates and CI summary passes.
7. Read `timings.md` for before and after medians.
