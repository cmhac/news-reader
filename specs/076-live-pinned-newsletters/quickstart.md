# Quickstart: validate live pinned newsletters

1. `pnpm --filter @news-reader/client test -- useFeed order Feed` (unit): late older newsletter appears in the pinned group after one check; no duplicate; hidden stays hidden; failed check changes nothing.
2. Playwright `feed-pin-live.spec.ts` (stubbed backend): start with no unread newsletter, let the stub return one older than the top item, trigger a check (window focus); the pinned group and header count both show it with no tap.
3. Playwright: `pnpm gate ci-run --scope frontend --base origin/main --stage e2e` (or run `feed-pin-live.spec.ts` alone).
4. Visual QA: light, dark, e-ink at 390 and 1280 (visual-qa skill), then `pnpm gate qa-report --write` and `pnpm record:ui`.
