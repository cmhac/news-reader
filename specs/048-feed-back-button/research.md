# Research: Back button on a single-source feed

## R1. Where the button lives

- **Decision**: In `Feed.tsx`'s header, wrap the `h1` and a new button in a title group (`.nr-feed__titlegroup`, flex, `align-items: flex-start`, `min-width: 0`). The button comes first, then the title.
- **Rationale**: Keeps the existing row (`title` left, "Sources ▾" right) and the h1 text unchanged for screen readers and existing tests. Centering the group keeps the chevron beside the middle of a long, wrapped name (R4).
- **Alternatives**: Putting the chevron inside the `h1` (rejected: changes the heading's accessible name); a separate row above the title (rejected: Chris asked for it left of the name).

## R2. What it does

- **Decision**: `onClick={() => choose({ kind: 'all' })}`. `choose` already closes the source menu and pushes `/feed`.
- **Rationale**: Same result as picking "All sources" (FR-002, FR-006, clarification A). No new state.
- **Alternatives**: `navigate(-1)` (rejected: the reader may have arrived from Sources or a deep link); `navigate('/feed', { replace: true })` (rejected by clarification).

## R3. Look

- **Decision**: Reuse `ChevronLeft` from `@news-reader/ui` (export it from the index) in a 44 px square, borderless, transparent button in `--nr-color-ink`, with `:focus-visible` outline `var(--nr-focus-width) solid var(--nr-color-ink)`. A negative inline start margin pulls the glyph toward the header's padding edge so the name does not shift far right, while the 44 px target stays inside the header.
- **Rationale**: Matches the newsletter reading view's back control (spec 039) and the Kinds rules (ink, no accent, 3 px focus ring, 4 px in e-ink through the token).
- **Alternatives**: A text "← All sources" link (rejected: mockup approved icon-only); a bordered button (rejected: competes with "Sources ▾").

## R4. Vertical alignment with the title

- **Decision**: The title group centers its items (`align-items: center`), so the button's center sits on the center of the whole title, between the lines when a long name wraps (Chris, Dec 11). The menu button (`.nr-feed__row > .nr-button`) gets `flex-shrink: 0` and `white-space: nowrap`, because visual QA found "Source ▾" wrapping onto two lines beside a two-line name at phone width.
- **Rationale**: Chris asked for the arrow to be centered between the lines of a multi-line title.
- **Alternatives**: Centering on the first line only (the first draft; replaced by Chris's request).

## R5. Tests

- Unit: chevron absent on `/feed`; present with name "Back to all sources" on `?source=` and `?sender=`; clicking it goes to `/feed` and shows the "Feed" heading; it closes an open source list; on the filtered empty state it also works.
- Playwright: chevron sits left of the heading, centered on the whole title, at 320/390/1280 widths; its box is at least 44x44; focus ring visible (outline width) on keyboard focus; long name wraps without overlap; axe clean in light, dark and e-ink.
