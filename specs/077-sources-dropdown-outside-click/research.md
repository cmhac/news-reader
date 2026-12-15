# Research: Sources dropdown outside click

**Decision**: Listen for `pointerdown` on `document` (capture) and `blur` on `window`.

**Rationale**: `pointerdown` fires before the click, so the list closes as the press starts and the click still reaches its link or button (nothing is prevented or stopped). A click inside a sandboxed `srcDoc` iframe is invisible to the parent document, but the window loses focus to the frame, so `blur` with `document.activeElement` being an `iframe` detects it reliably in Chromium, Firefox and WebKit.

**Alternatives considered**:
- A full-screen transparent overlay: it would swallow the click, so a sidebar link needs a second click (violates FR-003), and it would still sit under or over the iframe unpredictably.
- `click` on `document`: misses the iframe and fires after the target's own handler, which can navigate away first.
- `pointer-events: none` on the frame while open: lets clicks fall through to the page, but the click would then not reach the newsletter's own links (violates FR-003).
- A message from inside the frame: the frame is sandboxed and holds publisher HTML we should not script.
