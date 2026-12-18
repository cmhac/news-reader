# Research: Sources popup closes cleanly on phones

## R1: Cause

Decision: the spec 077 `pointerdown` capture listener in `SourceFilter.tsx` closes the popup for any press outside `.nr-panel` and `[data-nr-filter-toggle]`. `.nr-backdrop` (`app.css`: absolute, inset 0, z-index 2) covers the Sources button, so a tap meant for the button has the backdrop as its target, which is not excluded. State updates, the backdrop unmounts, and the click that follows the press is dispatched to what is now under the finger: the button (toggle opens it again) or the feed item (opens it).

Rationale: matches Chris's two symptoms exactly, and the earlier spec 077 note says the backdrop covers the button.

## R2: Fix

Decision: skip presses whose target is inside `.nr-backdrop`. The backdrop's own `onClick` closes the popup, and because the backdrop is still mounted when the click arrives, it consumes it.

Alternatives: (a) swallow the next click with a capture listener after closing on press: more moving parts and timing; (b) move the Sources button above the backdrop: changes stacking and look; (c) close on `click` for everything: breaks the newsletter-frame and sidebar behaviour from spec 077, where the click must still reach its link.

## R3: Sources button above the backdrop

If a layout puts the button above the backdrop (wide screens), the press already skips it via `[data-nr-filter-toggle]`, and its click toggles. Unchanged.

## R4: Tests

A jsdom test cannot show where a real tap lands, so the unit test checks the listener ignores backdrop presses and still closes on others; the Playwright touch test taps at real coordinates with `page.touchscreen.tap` (no `force`), which is what exposes the bug on main.
