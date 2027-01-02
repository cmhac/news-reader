# Data model: Reading queue

## reader_queue_items (new table, schema reader-queue-item 1.0.0)

| Field | Type | Rules |
| --- | --- | --- |
| owner_id | uuid | the reader; deleted with them |
| item_id | uuid | the item; deleted with it |
| place | double precision | the order, lowest first; set by a trigger to the end when left out |
| added_at | timestamptz | when it was added |

- Primary key (owner_id, item_id): each item at most once. Index on (owner_id, place).
- Readers see, add, remove and reorder only their own. They can add news and their own newsletters, not Bluesky posts.

## Transitions

| Event | Effect |
| --- | --- |
| Added | a row at the end |
| Removed | the row goes |
| Undo | the row returns with its old place |
| A row is inserted in reader_item_state (read) | the queue row goes |
| A row is inserted in reader_hidden_items (hidden) | the queue row goes |
| The item is deleted | the queue row goes |
| Reordered | places become 1, 2, 3 in the order given; rows not named keep their order after those |

## queue_entries (new view)

Every `reader_items` column plus `queue_place` and `queued_at`, for the reader's queue. `feed-entry` gains those two optional fields.

## reorder_queue(p_items uuid[])

Saves the order of the reader's own queue.

## reader_collections

New and renamed collections can't be called Queue, in any capitalization (error 23514, the one All uses). Existing ones keep the name.
