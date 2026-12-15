# Research: Pinned newsletters update live

## R1: Cause

**Decision**: The "N new" check compares against the newest item on screen (`newSince(top.feed_time)`) and never touches the pinned group, while the count comes from `unreadCounts()`, which sees every unread newsletter.
**Rationale**: A newsletter that Gmail ingest adds late has a received time older than the top item, so it raises the count, never raises the prompt, and is never fetched. Refresh reloads the whole feed, which is why it then appears.
**Alternatives considered**: Compare by ingestion time instead of received time (needs a contract change and a new column; rejected as larger than the bug). Replace the whole pinned group on every check (reshuffles what the reader is reading; rejected, spec 043 wants the group steady).

## R2: How to refresh the group

**Decision**: On every check call `api.pinned(filter)` (already limited to unread, not hidden, newest two per sender) and add the rows whose id is not yet in the group. Keep rows already there, including ones the reader has since read.
**Rationale**: Reuses the reads the feed already makes; add-only keeps the group steady (FR-005). `pinned()` returns nothing in an outlet's view, so no group appears there.
**Alternatives considered**: Subscribe to Realtime (new infrastructure; rejected). Add only newsletters newer than the top (the bug).

## R3: Duplicates and the prompt

**Decision**: Merge pinned rows first, drop merged ids from the dated list, then compute `newSince` from the newest of both lists.
**Rationale**: A newsletter newer than the top item is then pinned immediately and not counted in the "N new" prompt (clarification 2).

## R4: Scroll jump

**Decision**: Rely on the browser's scroll anchoring on the feed scroller (no code), and verify in a Playwright test that the first dated item keeps its on-screen position when a row is added above while scrolled down.
**Rationale**: Anchoring is on by default in Chromium and Firefox; Safari lacks it, so the Playwright check covers Chromium and the plan notes Safari/WebKit as a manual device check. If the check fails, compensate scrollTop by the added height in the hook.
