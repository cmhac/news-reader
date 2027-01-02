# Database contract

- `select * from queue_entries order by queue_place, queued_at, id`: the queue as feed entries.
- `insert into reader_queue_items (owner_id, item_id[, place, added_at])`, ignoring an item that is there. Without a place it goes to the end.
- `delete from reader_queue_items where item_id = …`.
- `rpc reorder_queue(p_items uuid[])`.
- Anonymous visitors can do none of this. Row-level security limits signed-in readers to their own rows. `update` is granted on `place` only.
