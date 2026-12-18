# Research: Saved newsletters

## R1. Where the saved mark lives

- **Decision**: A new owner-only table `reader_saved_items (owner_id, item_id, created_at)`, primary key `(owner_id, item_id)`, cascading from `auth.users` and `items`; `created_at` is the saved time and the Saved page's order.
- **Rationale**: Same shape as `reader_hidden_items` (spec 043). A column on `items` would be shared with other readers for news and needs an update policy readers don't have; `reader_item_state` rows mean "read" and drive Gmail sync, so it must not carry saving (FR-011).
- **Alternatives**: `items.saved boolean` (rejected: items are not reader-writable); a flag in `reader_item_state` (rejected: Gmail sync, read semantics).

## R2. Keeping saved newsletters after stopping following the sender

- **Decision**: `newsletter_senders_after_update` deletes the sender's items except those the reader saved (`not exists` in `reader_saved_items`). The same applies to an approval undone (approved to pending). A new `after delete` trigger on `reader_saved_items` deletes the item when it is a newsletter whose sender is no longer approved (nothing else keeps it). Disconnecting Gmail deletes the senders, which cascades to every item and mark, as before.
- **Rationale**: Constitution VIII 4.1.0 and FR-012. Kept items keep `sender_id`, so their name and logo stay (spec Assumptions), and following the sender again finds them by `(owner_id, external_id)`, so the approval fetch and the worker (`on conflict do nothing`) never duplicate them.
- **Alternatives**: copying saved letters elsewhere (rejected: duplicates bodies and images); nulling `sender_id` (rejected: breaks the item check constraint and the name).

## R3. Keeping kept newsletters out of the feed

- **Decision**: A new view `reader_items` holds today's `feed_items` columns plus `saved_at` and `sender_followed` (false only for a newsletter whose sender is not approved). `feed_items` is redefined as `select <same columns>, saved_at, sender_followed from reader_items where sender_followed`, and `saved_items` as `select * from reader_items where saved_at is not null`. All three are `security_invoker`.
- **Rationale**: Every function and client query that reads `feed_items` (unread counts, pins, mark all read, paging, new-item checks) keeps leaving out newsletters from senders the reader stopped following, with no change of their own. The column list of `feed_items` keeps its order with new columns appended, so `create or replace view` works.
- **Alternatives**: a `sender_followed` filter added to every query and function (rejected: many places, easy to miss one); a second copy of the whole view body for Saved (rejected: two copies to keep in step).

## R4. Paging the Saved page

- **Decision**: Order by `saved_at desc, id desc`, 30 per page, cursor after `(saved_at, id)`, using the index `reader_saved_items (owner_id, created_at desc, item_id desc)`. No pinned group, filter, polling or Show hidden. E-reader reuses `useFeedPager`.
- **Rationale**: FR-006 and the clarified order; same page size and loading as the feed.

## R5. Client shape

- **Decision**: `FeedApi` gains `setSaved(id, saved)`, `savedPage(after?)`, `savedEntry(id)` and `savedCount(senderId)`, implemented for Supabase and the demo. A `useSaved` hook keeps the Saved list; a new `Saved` page at `/saved` and `/saved/letter/:id`. `Letter` takes the bookmark state from its entry and calls `api.setSaved` itself (optimistic, reverts with "Couldn’t save. Check your connection and try again."), telling its screen through `onSavedChange`. `LetterFrame` gets `save` and `backLabel` props.
- **Rationale**: One API for both backends, as for hiding (spec 043); the reading view behaves the same from either screen.

## R6. Bookmark icon and nav

- **Decision**: A ribbon path `M6 3h12v18l-6-4.5L6 21z`, outlined (fill none) when not saved and filled (fill currentColor) when saved, as in the approved mockups; `aria-label="Save"` with `aria-pressed`. The Saved nav place uses the outline ribbon. Unsave in menus uses the ribbon with a cross.
- **Rationale**: Filled vs outlined differ by shape, not colour (E-reader, FR-014).
