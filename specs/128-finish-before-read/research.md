# Research: Finish a newsletter before it counts as read

## R1. Telling the reader's scrolling from the app's

- **Decision**: treat every scroll as the reader's unless the app just set that position, the letter's size changed since the last scroll, the letter is still settling (spec 112), or the find bar is open.
- **Rationale**: listening for touches and keys misses screen reader scrolling and dragging the scrollbar, which send none. Clamping and scroll anchoring always come with a size change.
- **Alternatives**: input events only (misses the cases above); coverage of every part seen (more to store, and not what Chris asked for).

## R2. Measuring 80%

- **Decision**: seen = (scroll position + screen height) / full height. In E-reader mode, (page + 1) / pages.
- **Rationale**: it is the share that has passed the bottom of the screen, so a 1.2-screen newsletter and a 40-screen one are judged alike. The leftover 20% absorbs footers.
- **Note**: when screen height / full height is already 0.8 or more, the letter counts by time on screen instead. A one-second tick checks this, so late pictures that make it longer stop the count.

## R3. Where the pinned rule lives

- **Decision**: a function, `pinned_newsletter_ids()`, returns the unread letters that are in the sender's two newest or started. The client then reads those rows. `feed_unread_counts()` and `alert_unread_count()` gain the same "or started".
- **Rationale**: today the client downloads up to 5,000 ids to rank them. A started letter can be older than the 200 newest unread ones the client reads, so filtering in the client could miss it.
- **Alternatives**: a `started_at` column on `feed_items` (means redefining a large view that other open branches may also change); a third client query (same rule in one more place).
- **Also**: `alert_unread_count()` counted letters kept from a sender the reader no longer follows. They are never pinned, so it now needs an approved sender too (FR-009).

## R4. When is it started, and what clears it

- **Decision**: insert once, never delete. Pinning needs started and unread, so finishing takes it out and Mark unread brings it back.
- **Rationale**: no ordering problem between two writes, and a mark can be sent twice safely.

## R5. The two-minute clock

- **Decision**: a one-second tick adds the time since the last tick (at most 2 seconds, so a sleeping device adds nothing) to each read, pinned newsletter while the feed is on screen. The record `{id: [read at, viewed ms]}` is written on each tick that changes it, in `localStorage`.
- **Rationale**: a phone can discard the page without warning, so a write at the end is not enough. The coordinator asked for survival across reloads.
- **On load**: ids read less than 24 hours ago with time left are fetched one by one (there are rarely more than a few) and put back if still read, visible, followed and part of the view.

## R6. Is the feed on screen

- **Decision**: the page is visible, the list is not hidden behind a letter (phones), and no article sheet is open.
- **Rationale**: iOS shows articles in a Safari view over the app, and the page may still report itself visible. `@capacitor/browser` 's `browserFinished` event tells when it closes. Becoming visible again also clears it, in case the event is missed.
