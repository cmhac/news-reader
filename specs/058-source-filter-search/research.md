# Research: Search the feed's source filter

## R1. Matching

- **Decision**: Reuse `searchText` (trim, lower-case) and `splitMatch` (bold the first match) from `apps/client/src/senders/search.ts`; match on the option's name only.
- **Rationale**: Same behaviour as the senders search Chris already uses; spec assumption says name only.
- **Alternatives**: Fuzzy matching (surprising results, no ask for it); matching the kind label too ("newsletter" would match everything).

## R2. "Computer" for the focus rule (clarify Q1 B)

- **Decision**: A new `onComputer()` in `apps/client/src/native/onComputer.ts`: false in a phone shell; true in the desktop shell; in a browser, true unless the screen is touch-only (`(hover: none) and (pointer: coarse)`). This is exactly spec 054's rule (`showsPreviewLinks`), which is rewritten to call it so the two never drift.
- **Rationale**: One definition of "computer" across the app; the spec cites spec 054's rule.
- **Alternatives**: Screen width (a narrow desktop window is still a computer; a big tablet is not).

## R3. Focus on open

- **Decision**: On open, focus the search input when `onComputer()`; otherwise keep today's behaviour (focus the selected option). Use `preventScroll` is not needed: the box is at the top of the panel.
- **Rationale**: Clarify Q1 B; phones avoid an on-screen keyboard covering the list.

## R4. Escape (clarify Q3 B)

- **Decision**: The input's `onKeyDown` handles Escape when text is present: `preventDefault` + `stopPropagation` (so the panel's document-level Escape listener does not close it), clear the text, keep focus. With the box empty, the event bubbles and the existing listener closes the panel.
- **Rationale**: React handlers run at the root before the event reaches `document`, so stopping propagation there prevents the close. `type="search"` already clears on Escape in Chromium; handling it ourselves makes every engine behave the same.

## R5. Announcing matches

- **Decision**: A `role="status"` line under the list: "N sources match “text”" (or "1 source matches"), and the no-match message in the same region. Empty when there is no search.
- **Rationale**: Polite announcement without moving focus (FR-009); also the visible count in the mockup.

## R6. Layout

- **Decision**: The heading becomes a flex row (`justify-content: space-between`, `flex-wrap: wrap`, gap); the box is `flex: 1 1 12rem; max-width: 15rem` and wraps under the label on narrow panels (container is the panel; wrapping covers 320 px without a media query). Reuse `.nr-senders__search`, `__search-input`, `__search-clear`, `__search-icon` classes; override only margin and width.
- **Rationale**: Mockup frames; no sideways scroll; one look with spec 035.
- **Alternatives**: Media query at 360 px (wrapping is simpler and adapts to the desktop panel width too).

## R7. The chosen source when it does not match

- **Decision**: Filtering applies to every source option including the chosen one; the current filter is not changed by searching.
- **Rationale**: Spec edge case.
