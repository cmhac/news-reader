# Worker contract changes

- `GmailClient.list_changes` removed. Every reader's steady run uses `list_history` (history type `messageAdded` only).
- `HistoryChanges` keeps `added` and `latest`; `read` and `unread` removed.
- `GmailStore.apply_read_states` removed from the protocol and the Supabase store.
- Run log line drops `from_gmail` counts; `labelled`, `marked_read` and `marked_unread` (app-to-Gmail) stay.
- `push_changes` (app to Gmail) unchanged.
