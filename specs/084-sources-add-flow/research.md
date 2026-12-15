# Research: Sources shows followed outlets, with an Add new sources flow

## R1. Where Discover's headlines come from

- **Decision**: `feed.page({ kind: 'source', id }, undefined, { limit: 2 })` per unfollowed outlet, run in parallel; the preview uses the same call with the normal page size.
- **Rationale**: the `feed_items` view (spec 062) returns an outlet's items for a single-outlet filter even when the reader does not follow it (`hidden` is only applied to the whole feed). Every catalogue outlet's stories are collected regardless of followers, so nothing new is fetched or stored (FR-014). A `limit` option avoids pulling 31 rows to show 2.
- **Alternatives**: a new SQL function returning the newest N per source in one call (needs a migration and contract change for a 5–50 outlet list; rejected for now); reading `items` directly (bypasses the view's per-reader columns).

## R2. Which outlets the reader follows

- **Decision**: new `CatalogueApi.chosen(): Promise<Set<string>>` reading the reader's own `reader_sources` rows (RLS: own rows only); the demo backend derives it from its shared `hidden` set.
- **Rationale**: `feed_unread_counts().hidden` only covers active outlets and outlets with items; an outlet an administrator turned off would vanish from a follower's list. Reading the choice directly is exact (spec edge case: inactive followed outlet stays with "No new stories").
- **Alternatives**: keep deriving from counts (misses inactive outlets without items).

## R3. Stop following: swipe on touch, ⋯ on pointer

- **Decision**: decide with `(pointer: coarse)`, as the feed does (spec 043). Touch: a swipe-to-reveal row; dragging left past 72 px (or a third of the row) snaps open and shows a "Stop following" button; tapping it acts; tapping elsewhere or swiping back closes it. Pointer: a ⋯ icon button opening a small menu ("Open its stories", "Stop following"), closed by Escape or an outside click. Both paths call the same handler, then show the Undo bar (`UndoBar`, spec 043) for 6 s.
- **Accessibility**: on touch the reveal button is in the DOM after the row (visually under it) with `aria-label="Stop following <name>"`, so screen readers and keyboards reach it without swiping; it slides into view on focus.
- **Rationale**: Option C's mockup; standard swipe-to-reveal (iOS Mail, Android Gmail) needs a second tap, which avoids accidental removal (Chris asked on Dec 12 for this pattern in the feed too). The feed's one-swipe `SwipeRow` acts on release, so it is not reused as is.
- **Alternatives**: always show a ⋯ button (works everywhere but is not the picked design).

## R4. Routes

- **Decision**: `/sources/discover` and `/sources/discover/:id`, handled inside `Sources` like `/sources/request` (the existing `/sources/*` route), so the Sources tab stays active and Back returns to the previous screen.
- **Alternatives**: reuse `/feed?source=<id>` for the preview (switches tab to Feed and its header has no Follow action).

## R5. Search

- **Decision**: a small `discoverSearch.ts` that trims, lower-cases and strips accents (`normalize('NFD')` minus combining marks) on both sides and matches name or domain; same `type="search"` box style as Senders and the source filter. The senders helper (`senders/search.ts`) only lower-cases, so it is not reused as is.

## R6. Followed/unfollowed state after a change

- **Decision**: Sources and Discover keep a local `chosen` set updated optimistically after each successful save, and reload counts; the feed screen reloads its data on mount, so stories appear without a page reload (FR-006).
