# Research: Back from a source returns to the previous page

## Decision 1: Remember the origin in router location state

- Decision: Pass `{ from, steps }` as the `state` of the navigation that opens the feed.
- Rationale: Browser history keeps an entry's state across reloads, dies with the tab, never reaches the server (FR-008) and keeps the address clean, so shared links stay plain.
- Alternatives: a `?from=` search parameter (leaks into shared links and the filter parser); sessionStorage (stale across tabs and entries); Sources passing nothing and the feed using `navigate(-1)` always (wrong after a letter round trip or a menu choice).

## Decision 2: Step back by a counted number of entries

- Decision: The origin carries `steps`, the number of history entries between the origin page and the current feed entry. The back button calls `navigate(-steps)`.
- Rationale: Satisfies "step back, no loop, no duplicate Sources" (clarification). Opening a letter and returning to the list each push an entry, so they carry `steps + 1`. The request page route is two entries away (Sources or Discover, then the request page, then the feed), so it passes 2.
- Alternatives: `navigate(from, { replace: true })` (leaves Sources twice in history, breaking FR-005); changing the letter's back to replace entries (touches spec 039/068 behavior; out of scope).

## Decision 3: No fallback when the history is shorter than expected

- Decision: The back button always calls `navigate(-steps)`.
- Rationale: The origin lives in a history entry, and entries before it are never removed while it exists (a new tab starts with no origin), so the entries to step back over are always there. A guard on `window.history.length` would also be wrong in the in-memory router the unit tests use.

## Decision 4: Menu choices reset the origin

- Decision: Choosing a source in the feed's "Sources ▾" menu navigates without state, so the back button then shows the full feed (spec Story 3, scenario 3).
