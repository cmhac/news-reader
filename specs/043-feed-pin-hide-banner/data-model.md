# Data model: spec 043

## reader_hidden_items (new table)

| Column | Type | Rules |
| --- | --- | --- |
| owner_id | uuid | not null, references auth.users on delete cascade |
| item_id | uuid | not null, references items on delete cascade |
| created_at | timestamptz | not null, default now() |

- Primary key (owner_id, item_id); index on item_id.
- RLS: select, insert, delete only where `owner_id = auth.uid()`; no update; anon nothing.
- No row means shown. Independent of `reader_item_state` (read) and `reader_hidden_sources` (outlet hidden).
- Schema: `packages/contracts/schemas/reader-hidden-item.schema.json` (x-db.table `reader_hidden_items`).

## feed_items (view, changed)

- New last column `item_hidden boolean`: a `reader_hidden_items` row exists for the caller and the item.
- Contract: `feed-entry` gains optional `item_hidden` (boolean), x-version 3.3.0.

## feed_unread_counts() (changed)

- `unread` counts entries that are not read and not `item_hidden`. `total` is unchanged (the source has items).

## mark_all_read() (changed)

- Leaves `item_hidden` entries alone.

## Client state (not stored on the server)

| State | Where | Lifetime |
| --- | --- | --- |
| Pinned ids | `useFeed` | Until the feed screen unmounts, the filter changes or the page reloads |
| Show hidden items | `Feed` screen state | Until the app or page starts again (off by default) |
| Hide queue | `localStorage` `nr.hideQueue.v1` | Until sent |
| Banner closed count | `localStorage` `nr.sendersBanner.closedAt` | Until the waiting count drops to 0 |

## State transitions (one item, one reader)

- Visible → Hidden: Hide (menu or swipe). Hidden → Visible: Undo within 6 s, Unhide (menu or swipe with the switch on).
- Read state is never changed by these transitions.
