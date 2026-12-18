# Quickstart: Font size setting

Prerequisites: `corepack enable && pnpm install`.

## Automated

1. `pnpm --filter @news-reader/ui test` and `pnpm --filter @news-reader/client test` (tokens, slider, menu footer, hook, font rewrite, Settings, Letter).
2. `pnpm dev:web`, then in another shell `pnpm --filter @news-reader/client exec playwright test text-size` (all four steps, three modes, phone and computer widths, axe).
3. `pnpm gate snug` (no overflow, overlap or clipping at Small and Extra large).

## By hand (sample app: `http://localhost:5173/?demo=reader`)

1. Settings, Display: move Font size to Extra large. The sample paragraph and the whole Settings screen grow; icons stay the same size.
2. Feed: headlines, times and labels are larger, long names wrap, nothing is cut off, no sideways scroll.
3. Open a newsletter, open ⋯ at the top right: the Text size slider shows Extra large. Move it to Small: the newsletter text shrinks at once, the menu stays open, your place in the letter is kept, images keep their size.
4. Reload: the app opens at the chosen size without flashing at Default.
5. Open the app in a second browser profile or device: it is at Default (the setting is per device).
6. Switch to E-reader mode: pages recompute for the new size.
7. Repeat steps 1 to 3 in Dark mode.

## Same place after a size change

The reading view's frame is same-origin on every platform (Chris chose this on Dec 17 so desktop keeps the reader's place too); it still runs no scripts. The public shared page keeps the locked-down sandbox.
