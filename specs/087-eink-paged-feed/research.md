# Research: E-reader mode (spec 087)

## R1. Recognising an e-reader

**Decision**: read the device model and match it against a list of e-reader models; also accept `(update: slow)`.
- Chrome on Android reports a fixed "Android 10; K" in its user agent string since Chrome 110. The real model is only available from `navigator.userAgentData.getHighEntropyValues(['model'])` ([Chrome: user-agent reduction on Android](https://developer.chrome.com/blog/user-agent-reduction-android-model-and-version), [MDN getHighEntropyValues](https://developer.mozilla.org/en-US/docs/Web/API/NavigatorUAData/getHighEntropyValues)).
- Android WebView (our Capacitor shell) was left out of that reduction and still puts the real model in its user agent ([blink-dev: UA reduction phase 6, "Only for Android", WebView keeps model](https://groups.google.com/a/chromium.org/g/blink-dev/c/zVOEHwgyyu4/m/8KljdSN9AQAJ)). So the fallback parses `Android x; <model> Build/` from the user agent string.
- Model names come from KOReader's Android device table ([android-luajit-launcher DeviceInfo.kt](https://github.com/koreader/android-luajit-launcher/blob/master/app/src/main/java/org/koreader/launcher/device/DeviceInfo.kt)). It matches lower-cased `Build.MODEL` values: Onyx `poke4`, `poke4lite`, `poke5p` (Poke 5), `poke5s`, `poke6`, `noteair2`/`noteair3`/`noteair3c`/`noteair4c`/`noteair5c`, `novaair`, `novaair2`, `novaairc`, `novapro`, `nova3color`, `palma`, `palma2`, `palma2_pro_c`, `page`, `leaf*`, `go6`, `go7`, `go103`, `gocolor7`, `tabultra*`, `notes`, `notex2`, `mc_note4`, `tagus_pokep`, `jdread`. Tolino models include `tolino` and `tolino epos 3`. Other entries are PocketBook, Meebook, inkBOOK, Hisense `hitv205n` and `ainote`. The Poke 5's `poke5p` matches the earlier finding ([stek29, KOReader patch](https://stek29.rocks/2025/06/12/koreader-patch.html)).
- The CSS `update` media feature exists ([Chrome blog](https://developer.chrome.com/blog/css-update-media-query)). It is only a bonus signal, because Android e-readers are expected to report `fast`.

**Rationale**: browsers expose no e-ink flag. The model list is device-local (FR-011), cheap to update, and Undo covers a wrong guess.

**Alternatives**: a `monochrome` media query (Boox reports colour); measuring refresh rate (unreliable, costs battery); a server-side list (FR-011 forbids sending it).

## R2. Device-only switch that survives sign-in

Today `useDisplayMode` replaces the device copy with the account's saved theme on sign-in. A device-only switch saved in `nr.mode` would be overwritten.

**Decision**: a separate device record `nr.ereader` (`on` | `done`). While it is `on`, the effective theme is `eink` whatever the account says, and the pre-paint script honours it too. Undo or any explicit choice in Settings sets `done`. `useDisplayMode` exposes `settled` (the account theme has loaded or failed, or the reader is signed out). The switch waits for it, so a reader whose account already says E-reader never sees the bar (US2-5).

**Alternatives**: saving `eink` to the account (spec says device only); a server flag (FR-011).

## R3. Newsletter pages

**Decision**: CSS multi-column inside the sandboxed newsletter document. This was prototyped on the real letter view on Dec 15 (mockup board N1–N3): 3 clean pages, no clipped lines.
- `html`: `height:100vh; overflow:hidden; column-width:100vw; column-gap:0; column-fill:auto; padding-block` for top and bottom margins. `body`: `margin:0; padding-inline:16px`, so every page gets side margins. One column is exactly one frame wide, so page k starts at `k × clientWidth`.
- Smart breaks (FR-016):
  - `p, li, blockquote, td { orphans:2; widows:2 }`;
  - `h1–h6 { break-after:avoid }`;
  - `img, figure, tr, blockquote, li, pre, table a { break-inside:avoid }`;
  - `* { max-width:100% }`;
  - `img { height:auto; max-height:calc(100vh − margins); object-fit:contain }`.
- A layout pass from the app (no script in the frame):
  - (a) Before paging, it collapses empty spacers: elements with no text and no picture lose their fixed height, padding and margin (FR-016 last bullet).
  - (b) Any `break-inside:avoid` block taller than half a page gets `break-inside:auto`, so moving it whole never leaves more than half a page empty.
  - (c) The page count comes from the right edge of the last visible content, not `scrollWidth`, so trailing blank columns never count.
- The frame gets `allow-same-origin` in paged mode so the app can run the pass and set `scrollLeft`. There is still no `allow-scripts`, so the newsletter can run nothing and reach nothing it couldn't before (FR-017). This is the same posture as the phone shells since spec 033 R4.
- `overflow:hidden` here is the page mechanism inside the newsletter document, not an app layout. Snug measures the app's DOM, and the frame box itself is unchanged.

**Alternatives**: splitting the HTML into page documents (breaks tables and layout); CSS paged media (`@page`) works only for print; scroll-snap (still scrolls, which smears on e-ink).

## R4. Feed pages

**Decision**: a measured pager. The feed's rows become a flat list of blocks: pinned heading + first pinned item, items with their day heading, and the end note. On a page the app renders blocks from the page's first block. In a layout effect (before paint) it counts the blocks whose bottom is inside the list, then renders only those. The page bar sits outside the list. Nothing is clipped, so no `overflow:hidden`; a block taller than the list gets a page of its own (US1-4). Pages are remembered as a stack of first-block keys, so Newer shows exactly the earlier page. The pager re-measures on resize (same first block) and resets on filter change or new items at the top (FR-008). It stays mounted while a phone shows a newsletter, so returning keeps the page.

**Alternatives**: CSS columns for the feed (splits items, and focus order is odd); fixed items per page (items vary in height, which cuts or wastes space).

## R5. Gestures

**Decision**: one helper turns pointer and key input into `next`/`prev`:
- an edge tap is a click within `min(15% of width, 64px)` of the left or right edge (`event.detail > 0`, so keyboard "clicks" never count);
- a swipe is horizontal movement over 48 px that is larger than the vertical movement;
- keys are PageDown/ArrowRight/ArrowDown (next) and PageUp/ArrowLeft/ArrowUp (prev).

In paged mode the feed rows are not wrapped in `SwipeRow` (a sideways swipe turns pages). Hide stays in the item menu (long press, ⋯). Pull-to-refresh works on page 1 only. In the newsletter, the same helper listens on the frame's document.

## R6. Name and tooling

The UI says "E-reader". Code, tests, tooling and `?mode=eink` keep `eink` (FR-012). The visual-qa, record-ui and qa-report modes stay `light,dark,eink`, so they cover E-reader with page turns as they covered E-ink (FR-014). No constitution amendment is needed.
