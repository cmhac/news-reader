# Quickstart: check the newsletter reading room

Prerequisites: `corepack enable && pnpm install`; in cloud threads `PW_CHROMIUM_PATH=/opt/pw-browsers/chromium`.

1. Unit tests: `pnpm --filter @news-reader/ui test` and `pnpm --filter @news-reader/client test` (ImagesButton states and closing, LetterFrame bars, prepareNewsletter head and padding, Letter heading and placeholder taps).
2. Snapshot page: `pnpm dev:web`, open `/__ui/letter-frame?mode=light|dark|eink`; every image state, the open menu, a long sender name and the desktop toolbar show. Compare with `design/png/OptionA-*.png` and `Desktop-*.png`.
3. Demo newsletter on a phone width: open `/feed/letter/demo-letter-1` at 390 × 844 and 320 × 640. Expected: one bar at most 49 px tall (48 + border); date and subject scroll away; nothing else fixed; body side padding 12 px; tapping the images button opens the menu; Escape closes it and focus returns.
4. Desktop width (1440): the toolbar has Feed, the images button, Mark unread, Share; the header and 20 px margins stay; no images line.
5. Gates: `pnpm gate snug`, `pnpm --filter @news-reader/client exec playwright test tests/ui/letter.spec.ts` (axe included), then the visual-qa skill and `pnpm gate qa-report --write`.
6. Phone shells (by hand or the Android CI smoke): tapping a "Remote image hidden" box opens the images menu.
