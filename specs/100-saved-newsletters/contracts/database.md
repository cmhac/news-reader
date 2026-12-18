# Database contract: Saved newsletters

- `public.reader_saved_items(owner_id, item_id, created_at)`; RLS owner-only select/insert/delete. Insert only for an item that is a newsletter with `owner_id = auth.uid()`.
- `public.reader_items`, `public.feed_items`, `public.saved_items`: see [data-model.md](../data-model.md). Another reader's marks never show: `saved_at` joins on `owner_id = auth.uid()`.
- Client calls (PostgREST):
  - Save: `upsert reader_saved_items {owner_id, item_id}` ignoring duplicates.
  - Unsave: `delete reader_saved_items where item_id = :id`.
  - Saved page: `select * from saved_items order by saved_at desc, id desc limit 31`, after a cursor `(saved_at, id)`.
  - One saved entry: `select * from saved_items where id = :id`.
  - Saved count for a sender: `select count from saved_items where sender_id = :id` (head).
- Triggers: `newsletter_senders_after_update` keeps saved items; `reader_saved_items_after_delete` deletes a newsletter whose sender is not approved.
- Gmail: nothing here enqueues a Gmail change.
