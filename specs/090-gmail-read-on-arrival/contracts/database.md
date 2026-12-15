# Database contract

`public.items_gmail_sync()` (after insert on `public.items`, security definer): for `platform = 'newsletter'` with an owner whose `gmail_accounts.sync_enabled_at` is set, upserts `gmail_sync_changes (owner_id, item_id, message_id, add_label = true, want_read = true)`. On conflict it sets `add_label = true` and keeps an existing `want_read` (the reader's wish wins). Execute revoked from public roles as before. No schema or `x-version` change.
