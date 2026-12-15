# Quickstart: read newsletters leave the pinned section

Prerequisites: `corepack enable && pnpm install`.

1. Unit tests: `pnpm --filter @news-reader/client test -- useFeed Feed` (fake timers prove 29 s stays, 31 s gone, unread cancels, per-row timers, no double listing).
2. Demo: `pnpm dev:web`, open `http://localhost:5173/feed?demo=1`, open a pinned newsletter, go back: it shows as read in the "Unread newsletters" group and leaves 30 seconds after it was opened; it then appears in the dated list.
3. Playwright: `pnpm --filter @news-reader/client exec playwright test tests/ui/feed-pin-leave.spec.ts --workers=1`.
4. Scroll check: scroll down the feed, wait for a row to leave: the content on screen stays put.
5. Visual QA: follow the `visual-qa` skill in light, dark and e-ink; `pnpm gate qa-report --write`.
