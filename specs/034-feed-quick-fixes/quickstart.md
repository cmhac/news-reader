# Quickstart: Feed quick fixes

Prerequisites: `corepack enable && pnpm install`; in cloud threads `PW_CHROMIUM_PATH=/opt/pw-browsers/chromium`.

1. Unit tests: `pnpm --filter client test` passes, including the empty pane text, the color-scheme rules and the source list rules.
2. UI suites: `pnpm --filter client e2e tests/ui/feed-quick-fixes.spec.ts` passes: computed `color-scheme` on `<html>` matches the table in [contracts/ui.md](contracts/ui.md) for each mode and for "match device" with light and dark emulation; the empty pane text is centered within 2 px; a hidden outlet is not in the list.
3. By hand: `pnpm dev:web`, open http://localhost:5173/feed at 1280 px wide, switch Settings › Display to Dark: the feed's scroll bar track is dark, no white bar. Open a newsletter: its scroll bar is dark too. Switch to Light and E-ink: light scroll bars.
4. Hide an outlet in Sources, back to Feed, open "All sources ▾": the outlet is not listed. Open it from Sources: it is listed, checked, labeled "hidden from your feed".
5. `pnpm gate snug` and the axe checks pass; visual QA report written with `pnpm gate qa-report --write`.
