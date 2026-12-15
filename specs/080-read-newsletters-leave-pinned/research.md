# Research: read newsletters leave the pinned section

**Decision 1: where the timer lives.** In `useFeed`, derived from state (pinned rows that are read, from `read_at`). Rationale: Undo, mark-unread and re-read all keep working with no special cases, and a reload needs no cleanup because the group rebuilds from unread rows only. Alternatives: a timer started inside `setRead` (misses Undo restoring a read row; needs explicit cancel paths); a CSS animation (cannot remove the row from the list data, so counts and "show older" would disagree).

**Decision 2: where the leaving row goes.** Into the dated list at its newest-first place when it is within the loaded pages, otherwise left to the next page. Rationale: the dated list is cursor paged, so inserting a row older than the cursor would later show twice or out of order. `dated()` already filters only rows still pinned, so a released row arrives with its page.

**Decision 3: read elsewhere.** Out of scope. `check()` fetches the pinned list with `api.pinned()`, which returns unread newsletters only, and never refreshes read state of rows on screen, so the open feed cannot tell a row was read in Gmail or on another device. Telling a read row from a hidden or re-ranked one would add guesswork. A reload already drops it. Spec FR-007 records this.

**Decision 4: scroll place.** Native scroll anchoring is off for the feed (spec 076), so the feed compensates itself. For a shrinking group, anchor on the first visible rows' offsets (a pure height delta is zero because the row moves from above to below the viewport). At the top of the feed nothing is compensated.

**Open questions resolved by clarify**: the 30 seconds count from when the newsletter was marked read, not from the reader's return to the feed.
