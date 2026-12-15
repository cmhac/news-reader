# Quickstart: E-reader mode (spec 087)

## Local

1. `pnpm dev:web`, then open `http://localhost:5173/feed?demo=reader&mode=eink`.
   - The feed shows whole items and the page bar reads "Page 1", with Newer disabled.
   - Click near the right edge, press Older, or press PageDown: you get page 2 at once, starting with the next item.
   - Newer brings back page 1 exactly as before.
2. Open a newsletter on the same address. It shows "Page 1 of N" with no scroll bar.
   - Turn the pages. No line is cut at a page edge.
   - Next on the last page reads "Back to feed" and returns to the feed page you left.
3. `?demo=reader` without `mode`: the feed scrolls exactly as before (FR-001).
4. Settings › Display lists "E-reader" with its new description.
5. Switch: open `/feed?demo=reader&ereader=1` in a fresh profile (clear `nr.ereader`).
   - The bar "E-reader mode is on…" shows with Undo.
   - Undo restores the previous mode. Reload, and no bar shows.
6. Tests:
   - `pnpm --filter @news-reader/client test`
   - `PW_CHROMIUM_PATH=/opt/pw-browsers/chromium pnpm --filter @news-reader/client exec playwright test tests/ui/ereader-pages.spec.ts`

## On the Boox Poke (Chris, after merge to dev)

1. Clear the app's site data (or install fresh). Sign in, and finish or skip setup.
   - E-reader switches on with the Undo bar (SC-003).
   - On a phone, nothing changes.
2. Read 50 feed items and a long newsletter without scrolling. Check that no item or line is cut off and that each turn takes under half a second (SC-001, SC-002, SC-006).
