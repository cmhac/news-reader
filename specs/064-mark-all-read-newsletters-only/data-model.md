# Data model: Mark all read for newsletters only

No new tables or columns. `mark_all_read(p_up_to, p_source_id, p_sender_id)` keeps its signature and its "outlet or sender, not both" error. New rule: it only writes `reader_item_state` rows for unread, not hidden items of kind `newsletter` (via `feed_items.source_kind`). Calls with an outlet id return no rows.
