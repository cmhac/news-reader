# Quickstart: validate the design system

Prerequisites: `corepack enable && pnpm install`; in cloud threads set `PW_CHROMIUM_PATH=/opt/pw-browsers/chromium`.

1. **Tokens and components**: `pnpm --filter @news-reader/ui test`. Expect: contrast test, generated-CSS check, raw-value guard and every component test pass at 100% coverage.
2. **Snapshot pages**: `pnpm dev:web`, then open `http://localhost:5173/__ui/feed-item?mode=dark` (also `light`, `eink`; replace `feed-item` with `web-view-frame`, `nav`, `empty-state`, `error-state`, `source-row`). Expect each page to match the PNG in `specs/008-design-system/design/png/`.
3. **Gates**: `pnpm gate snug` and `pnpm --filter client e2e`. Expect no Snug errors and no axe violations at phone and desktop widths in all three modes, and at 200% text size.
4. **No detail page**: tap the sample feed item on the sample screen; the web view frame opens with no screen in between.
5. **Token change** (SC-005): change `color.accent` in `tokens.ts`, run `pnpm --filter @news-reader/ui build:css`, and update snapshots once; every component reflects it with no per-component edit.
6. **Visual QA and recording**: run the visual-qa skill, `pnpm gate qa-report --write`, then `pnpm record:ui` and publish the artifact as CLAUDE.md describes.
