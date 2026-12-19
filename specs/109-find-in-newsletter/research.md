# Research: Find in a newsletter

## D1. How to highlight

- **Decision**: wrap matches in `<mark class="nr-find">` inside the live frame document, and unwrap them (then `normalize()` the parent) on close.
- **Rationale**: works in every shell the app ships (Safari 16 era WebViews, Android WebView, Electron) and styles can use background, outline and text decoration, which the e-ink and "not color alone" rules need.
- **Alternatives**: the CSS Custom Highlight API changes no DOM, but only paints color, background, underline and shadow (no outline for the current match) and is missing from older iOS WebViews. The browser's own `window.find()` is non-standard, cannot count matches and would highlight in the frame with the system style. Rejected.

## D2. What text counts as visible

- **Decision**: walk text nodes under the frame body; skip `script`, `style`, `noscript`, `template`, and any node whose parent chain has `display: none` or `visibility: hidden` (checked with `getComputedStyle` on the nearest element, cached per element); skip image alt text and link addresses (they are not text nodes). Whitespace runs (including newlines and non-breaking spaces) count as one space in both the text and the query; the query is trimmed. Matching is `toLowerCase()` on both sides, no accent folding.
- **Rationale**: matches what the reader sees; keeps counts equal to a case-insensitive count of the visible text (SC-003).
- **Words split by formatting**: concatenate text nodes of one block into one string with an offset map, so "news<b>letter</b>" matches as one word; a match across nodes is wrapped as several marks sharing one match index.

## D3. Frame rebuilds

- **Decision**: the frame is rebuilt (new iframe key) when the text size, mode or image checks change. The hook keeps `query` and `index` in React state; the frame's `onLoad` runs `apply(doc, query, index)` again when the bar is open.
- **Rationale**: FR-013. The reader's place is kept by the spec 097 mechanism; find only re-adds marks and scrolls to the current match.

## D4. E-reader pages

- **Decision**: after marking, find the page of the current mark with `Math.floor((rect.left + doc.documentElement.scrollLeft) / doc.documentElement.clientWidth)` and set it through the existing `setPage`. Marks add no layout width (inline), and `relayout()` runs after marking so the page count stays right.
- **Rationale**: FR-014. Reuses spec 087 code; no new paging logic.

## D5. Keyboard

- **Decision**: a `keydown` listener on the document while a newsletter is open: Ctrl/Cmd+F opens or refocuses the bar and `preventDefault()`s only when the letter is open and not in a text field of another dialog. The same shortcut is also attached inside the frame document (same-origin, no scripts added; the app adds the listener from outside), so it works when focus is in the newsletter. Escape closes the bar when focus is in it. Enter and Shift+Enter step.
- **Rationale**: FR-007; leaves the browser's find alone on every other screen. Phone shells have no hardware shortcut and use the menu.

## D6. Focus and accessibility

- **Decision**: the box is focused on open; the count is an `aria-live="polite"` text ("3 of 12", "No matches"); each button has a name (Previous match, Next match, Close find); on close focus returns to the ⋯ button when opened from the menu, else to the frame. The bar is `role="search"`.
- **Rationale**: FR-015.

## D7. Where the bar sits

- **Decision**: a `find` slot in `LetterFrame` directly under the top bar, above notices, as in the approved mockups. The bar is in normal flow (not fixed), so the on-screen keyboard cannot cover it and the e-reader page bar keeps the bottom.
- **Alternatives** (bottom, or replacing the top bar) were offered to Chris; he approved the top placement.

## D8. Highlight styling

- **Decision**: per-mode rules in the frame stylesheet. Light: matches `#FFE98A` on ink, current `#FFC933` with a 2 px ink outline. Dark: matches `rgba(255,214,10,.32)`, current `#FFD60A` on black with a 2 px white outline (checked against the dark rewrite of newsletter colors). E-ink: matches underlined 2 px, current inverted (black fill, white text) with outline. Each pair meets the existing contrast checks.
- **Rationale**: FR-011, SC-004; current match differs by more than hue.

## D9. Public shared page

- **Decision**: no find there (Assumption); that page keeps its locked-down frame and the browser's own find.
