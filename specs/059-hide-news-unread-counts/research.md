# Research: Show unread counts for newsletters only

## R1. Where counts come from

- Decision: keep `FeedApi.unreadCounts()` and the `feed_unread_counts` database function as they are; filter at display time by `SourceCount.kind`.
- Rationale: the story counts are still needed, unseen, to decide whether Mark all read is enabled (FR-007), and to keep the Sources panel's list rules (sources with items) unchanged. Dropping them server-side would need a migration for no reader-visible gain.
- Alternatives: a newsletter-only database function (rejected: contract change, and Mark all read would lose its signal).

## R2. One rule in one place

- Decision: a pure module `apps/client/src/feed/counts.ts` with `countsUnread(kind)` (true only for `newsletter`), `newsletterUnread(counts)` (sum over not-hidden newsletter rows) and `viewUnread(filter, counts)` (whole feed: newsletter sum; sender: its count; outlet or Bluesky: `null`), plus `unreadNewslettersLabel(n)`.
- Rationale: every screen asks the same question; one tested module makes it hard for a news count to sneak back (FR-001, FR-010).

## R3. Mark all read wording

- Decision: `ConfirmMarkAll` and `UndoBar` take `count: number | null`; `null` gives "Mark everything as read?", "Mark all read" and "Marked read". The feed passes the number only in a newsletter's view (clarify Q2).
- Alternatives: count only newsletters (rejected in clarify: stories are marked too).

## R4. Coordination with spec 058 (PR 110) and 057 (PR 108)

- Decision: build on main; whichever of 058 and 059 merges second merges main in and keeps both changes (search box plus newsletter-only counts in `SourceFilter.tsx`). 057 touches `ItemMenu.tsx`, which this feature does not change.
