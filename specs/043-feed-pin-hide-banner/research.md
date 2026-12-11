# Research: Pin unread newsletters, hide feed items, sender review banner

## R1. When the pinned group regroups

- **Decision**: The pinned ids are held in `useFeed` state, set when the feed's first page loads (the same effect that already reloads on filter change and Try again). The feed screen unmounts when the reader opens Sources or Settings, so coming back builds a fresh state; changing the source filter changes the hook's key; a reload or app start starts over. Opening a newsletter keeps the feed screen mounted on both layouts (spec 039 keeps the letter inside the feed screen), so it does not regroup. New-item checks, Show new and Show older items only add entries.
- **Rationale**: Matches "navigates away, refreshes, closes the app" (issue #53) with no extra bookkeeping; no timer or storage.
- **Alternatives**: Regroup on window focus (rejected: the list would move under a reader switching windows); store pinned ids in session storage (rejected: a reload must regroup).

## R2. How the pinned list is fetched

- **Decision**: One extra query on load: `feed_items` where `source_kind = 'newsletter'`, `is_read = false`, `item_hidden = false` (plus `sender_id` in a sender's view), newest first, at most 200 rows. The paged list is unchanged on the server; the client leaves pinned ids out of the dated list. New entries from Show new that are unread newsletters join the pinned group at its top.
- **Rationale**: Keeps the server paging and cursor rules untouched (spec 023); unread newsletters are few (approved senders only). 200 is far above any realistic backlog (SC-001 tests 50) and bounds the query.
- **Alternatives**: A server-side ordering key (unread newsletter first) in the view (rejected: breaks keyset paging and the "stays in place after read" rule needs client state anyway).

## R3. Where hidden state lives

- **Decision**: New table `reader_hidden_items (owner_id, item_id, created_at)`, primary key (owner_id, item_id), RLS select/insert/delete for the owner, cascades from users and items. `feed_items` gains `item_hidden` (appended last so the view is replaced in place). `feed_unread_counts()` counts unread only where not hidden; `mark_all_read()` skips hidden items. Coordinator confirmed (clarify).
- **Rationale**: A row in `reader_item_state` means "read" (`read_at not null`) and its trigger syncs Gmail (spec 040); a nullable hidden column there would break both. The existing view column `hidden` means "the reader hid this outlet", so the new one is `item_hidden`.
- **Alternatives**: `hidden_at` column on `reader_item_state` (rejected above); reusing `hidden` (rejected: different meaning, Sources depends on it).

## R4. Contract versioning

- **Decision**: `item_hidden` is an optional boolean on `feed-entry` (absent means false), `feed-entry` x-version 3.3.0 (after spec 044's 3.2.0); new `reader-hidden-item` schema 1.0.0; `packages/contracts/VERSION` 4.6.0 (minor). Planned as 4.4.0; spec 044 merged first with 4.5.0 and migration 20261211230000, so this feature moved to 4.6.0 and migration 20261211235000.
- **Rationale**: A new required field is a major change by the contract-change skill; optional keeps it additive, like `source_avatar_url` in spec 038.

## R5. Swipe on touch screens

- **Decision**: A client `SwipeRow` wraps each feed item on coarse-pointer devices (`(pointer: coarse)`), using touch events: it decides direction after 10px of movement (horizontal if |dx| > |dy|), follows the finger leftwards only, shows an ink strip with "Hide" (or "Unhide"), and on release past one third of the row width calls hide; otherwise it springs back. Vertical drags pass through to scrolling and pull to refresh. The row clips its own sliding layer (`overflow: clip` on the row), which is the control's design, not hiding a layout problem; Snug still measures the item inside. E-ink and `prefers-reduced-motion`: no transition.
- **Rationale**: No dependency; small; matches the existing hand-written pull to refresh.
- **Alternatives**: Ionic `IonItemSliding` (rejected: brings Ionic list styles and a reveal-then-tap pattern, two gestures instead of one).

## R6. The ⋯ button

- **Decision**: `FeedItem` gains an optional `menuLabel` prop: when set and `onMenu` exists, a separate `<button>` (32px icon, 44px hit area) sits at the item's top right, after the open button in tab order, `aria-label` "More actions for <headline>", `aria-haspopup="dialog"`. The client sets it on wide layouts only (phones keep long press and swipe). The menu stays the existing `ItemMenu` dialog; on wide layouts it is drawn as before (bottom panel) to keep one component, with Hide added last.
- **Rationale**: Nested buttons are invalid, so the ⋯ must be a sibling of the open button; one menu component keeps keyboard behavior already tested.

## R7. Hide feedback and offline

- **Decision**: Hiding removes the item at once and shows the existing Undo bar component with "Hidden" (6 s, `UNDO_MS`). Undo unhides. A failed save goes to a hide queue in `readQueue.ts` (key `nr.hideQueue.v1`, latest state per item), flushed with the read queue on every new-item check.
- **Rationale**: Same behavior as read state (spec 023), so offline hides survive.

## R8. The banner

- **Decision**: `SendersBanner` reads the waiting count from the existing `WaitingContext` (spec 025, polled every 2 minutes and on focus) and shows when the reader's Gmail connection exists and the count is above the closed count stored in `localStorage` (`nr.sendersBanner.closedAt`, a number). Close stores the current count; when the count drops to 0 the stored value is cleared so a later sender shows again. Review navigates to `/sources/senders`. It renders above `SyncNotice` inside the feed scroller, so both stack (clarify Q3).
- **Rationale**: Reuses the badge count, so banner and badge always agree (edge case); device-only like the spec 040 offer.
