# Data model

## `reader_started_items` (new table)

| Column | Type | Rule |
| --- | --- | --- |
| `owner_id` | uuid | the reader; deleted with the account |
| `item_id` | uuid | one of the reader's own newsletters; deleted with it |
| `started_at` | timestamptz | set by the server |

Primary key `(owner_id, item_id)`. The reader can read and add their own rows. No update or delete.

## Pinned rule

A newsletter is pinned and counted when it is unread, not hidden, from an approved sender, and either among its sender's two newest that are not hidden, or started.

## Device records

- `nr.leaving.v1`: `{ [id]: [readAtMs, viewedMs] }`. Dropped after 24 hours, when it leaves, when it is unread again, on sign-out and on Gmail disconnect.
- `nr.startedQueue.v1`: `{ [id]: "started" }`, started marks not yet sent.

## States of a newsletter in the feed

unread → (one screen or a page) started, unread → (80%, 5 s, or Mark read) read, waiting → (2 minutes viewed) read, in the dated list. Mark unread returns it to unread from either read state.
