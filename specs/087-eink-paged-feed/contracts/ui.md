# UI contract: E-reader mode (spec 087)

## Settings › Display
Radio choices, in order: Follow device · Light · Dark · **E-reader** — "Black and white, turns pages instead of scrolling. For e-ink screens". The save-failed message names "E-reader".

## Feed page bar (E-reader only, when the feed has items)
`<nav class="nr-pagebar" aria-label="Feed pages">`, under the list, above the tabs:
- `Button` "Newer" (disabled on page 1)
- `<span aria-live="polite">Page N</span>`
- `Button` "Older" (disabled when no later page and nothing more to load; shows "Loading…" while loading)

The list shows only whole rows. The banners and notices at the top of the list show on page 1. "Show older items" and the scroll sentinel are not rendered. The last page ends with "That is everything."

## Newsletter page bar (E-reader only)
Same `nav.nr-pagebar` under the frame, `aria-label="Newsletter pages"` (two navs can share a wide screen, so the labels differ): `Button` "Previous" (disabled on page 1) · `<span aria-live="polite">Page k of N</span>` · `Button` "Next", which reads "Back to feed" on the last page and then calls onBack.

## Gestures (both screens)
Right edge tap, left swipe, Next/Older, PageDown, ArrowRight and ArrowDown go forward. Left edge tap, right swipe, Previous/Newer, PageUp, ArrowLeft and ArrowUp go back. An edge zone is min(15% of width, 64 px). Edge taps count only on a feed row or the list margin, never on a banner, a button or a row's ⋯ menu; taps elsewhere act as today. No animation.

## E-reader switch bar
`UndoBar` with the text "E-reader mode is on: this looks like an e-ink screen." and Undo. It shows on the feed for 8 seconds, once per device.

## Test hooks
- `?mode=eink` gives E-reader with page turns (gates, recordings).
- `?ereader=1` makes the detector say yes (Playwright and demo only), and `?ereader=0` makes it say no. Neither is ever read from storage.
