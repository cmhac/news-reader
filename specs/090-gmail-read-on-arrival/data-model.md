# Data model

No new tables or columns. The queued Gmail change (`gmail_sync_changes`, spec 040) now gets `want_read = true` together with `add_label = true` when a newsletter is stored for a reader with sync on. `want_read` is later replaced by the reader's own read or unread action in the app. `reader_item_state` (the app's read marks) is not written on arrival.
