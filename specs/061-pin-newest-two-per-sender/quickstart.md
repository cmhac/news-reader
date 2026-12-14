# Quickstart: spec 061

Prerequisites: `pnpm install`; `PW_CHROMIUM_PATH=/opt/pw-browsers/chromium` for Playwright.

1. `pnpm --filter @news-reader/client test` passes (rule, API, demo API, feed hook).
2. `pnpm dev:web`, open `/feed` (demo backend): a sender with several unread newsletters shows only its 2 newest under "Unread newsletters"; older unread ones appear lower by date, still unread.
3. Open `/feed?sender=<id>`: at most 2 pinned.
4. Visual QA in light, dark and e-ink.
