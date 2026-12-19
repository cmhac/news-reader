# Data model: Save news articles

No new tables or columns. `reader_saved_items (owner_id, item_id, created_at)` now may reference an item with `platform = 'news'` as well as the owner's own newsletter. Deleting the item cascades the mark. `saved_items`/`reader_items` views are unchanged; `sender_followed` is already true for news, so a saved news card is never a "kept" item.
