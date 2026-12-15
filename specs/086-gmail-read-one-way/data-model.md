# Data model: Gmail read state never sets read state in the app

No tables or columns change.

- **reader_item_state** (row = read in the app): written only by the reader's actions in the app and app features (opening, Mark read/unread, Mark all read). The Gmail worker no longer writes it.
- **gmail_sync_changes** (pending app changes for Gmail): unchanged; still filled by triggers when the reader reads or unreads in the app, still drained by the worker.
- **Removed**: function `public.gmail_apply_read_states(uuid, text[], text[])`.
