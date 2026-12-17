# Research: Font size setting

## Decision 1: scale text tokens, not the root font size
- **Decision**: multiply only the `--nr-text-*` tokens by `--nr-text-scale` (set on `<html>`), instead of changing the root `font-size`.
- **Rationale**: tokens already use `rem`, so a root change would also grow spacing, icons (`--nr-icon`), thumbnails (`--nr-thumb`) and targets, which the spec forbids (FR-014). Scaling text only lets rows and buttons grow through their padding and line height.
- **Alternatives**: root font-size percentage (simplest, but scales icons and thumbnails and breaks FR-014); CSS `zoom` on the app (scales everything and is non-standard); browser text-size-adjust (not reliable on desktop).

## Decision 2: per-device storage in localStorage
- **Decision**: store the step key (`small|default|large|xlarge`) under `nr.textSize` in `localStorage`; no server field.
- **Rationale**: Chris chose per device. It needs no migration, works signed out (landing and sign-in), and a missing or bad value falls back to Default. The display mode already caches the same way (`nr.mode`).
- **Alternatives**: account setting (rejected by Chris); cookies (no need).

## Decision 3: apply before first paint
- **Decision**: `index.html` already applies the stored mode early; add the stored size to that script so the app never flashes at Default.
- **Rationale**: avoids a visible jump on every start.

## Decision 4: slider is a native range input
- **Decision**: `TextSizeSlider` wraps `<input type="range" min=0 max=3 step=1>` with a visible label, the step name and tick marks, styled with Kinds tokens.
- **Rationale**: keyboard (arrows, Home, End), touch and screen reader value text come free; 44 px target by padding.
- **Alternatives**: custom drag widget (more code, worse accessibility); a radio row (not what Chris asked: a slider).

## Decision 5: ⋯ menu footer slot
- **Decision**: `ActionMenu` gets an optional `footer` node rendered below the items inside the menu; it is outside arrow-key item navigation, and interacting with it does not close the menu. `LetterFrame`'s `more` prop carries it.
- **Rationale**: the menu already closes on outside press, Tab out and window blur only; a slider inside keeps it open (FR-009).

## Decision 6: newsletters scale by rewriting font sizes at sanitize time
- **Decision**: the frame's own sizes (body 15 px, head date 13 px, subject 22 px, placeholder 13 px) multiply by the scale; a new `fontScale.ts` pass over the sanitized HTML multiplies absolute font sizes (`px`, `pt`) in inline styles and `<style>` blocks and the `size` attribute of `<font>`. Relative units (`em`, `%`, `rem`, keywords) inherit from the scaled base and need no change. Images are never touched.
- **Rationale**: the frame is a separate document with sender CSS, so app tokens do not reach it. Zooming the frame would scale images (FR-010) and wide layouts. The dark-mode colour rewrite (spec 041) is the precedent for a sanitize-time pass.
- **Alternatives**: `zoom` or `transform: scale` on the frame body (scales images, breaks widths); injecting `text-size-adjust` (ignored on desktop).

## Decision 7: keep the reader's place in a newsletter
- **Decision**: a step change rebuilds the frame (as the dark/light mode change already does, see `useFrameMode`); the scroll position is saved as a fraction of the document height before the rebuild and restored on load. In E-reader mode the pager recomputes the page count and keeps the same fraction.
- **Rationale**: FR-005. A fraction is stable when line wrapping changes the height.

## Decision 8: layouts adapt through existing flex/wrap rules
- **Decision**: fix any clipping found by Snug and Playwright at Small and Extra large with real layout changes (wrapping, `min-height` instead of fixed height); never `overflow: hidden` to hide a problem.
- **Rationale**: Snug and the constitution forbid hiding problems; the mockups already show long names wrapping.
