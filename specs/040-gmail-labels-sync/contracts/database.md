# Contract: database

Migration `supabase/migrations/20261211200000_gmail_sync.sql`, test `supabase/tests/database/19_gmail_sync.test.sql`.

## Columns and table

See [data-model.md](../data-model.md). `gmail_sync_changes` has RLS enabled and no policies; `service_role` bypasses RLS. `anon` and `authenticated` have no grants.

## Triggers (security definer, `search_path = ''`)

- `items_gmail_sync` (after insert, for each row): when `new.platform = 'newsletter'` and the owner's `gmail_accounts.sync_enabled_at is not null`, upsert `(owner, item, message_id = new.external_id, add_label = true)`; on conflict keep `want_read`, set `add_label = true`.
- `reader_item_state_gmail_sync` (after insert or delete, for each row): skip when `current_setting('news_reader.gmail_origin', true) = 'on'`; skip unless the item exists, is a newsletter owned by the row's owner, and sync is enabled; upsert `want_read = (TG_OP = 'INSERT')`, `queued_at = now()`, `attempts = 0`.

## connect_gmail(token text, gmail_email text, token_scopes text[])

Unchanged signature and grants. After the existing upsert:

- `gmail.modify` in `token_scopes`: if `sync_enabled_at` was null, set it to `now()` and queue every stored newsletter of the caller with `add_label = true` and `want_read = exists(reader_item_state row)`, upserting (a pending row keeps its `want_read`).
- Otherwise: set `sync_enabled_at = null` (existing pending rows stay until reconnect; the worker skips readers without sync).
- A changed mailbox address resets `label_id` to null with the other mailbox fields.

## gmail_apply_read_states(p_owner uuid, p_read text[], p_unread text[]) returns table(read int, unread int, skipped int)

Security definer, execute granted to `service_role` only. Sets `news_reader.gmail_origin = on` for the transaction. For ids in `p_read`: insert `reader_item_state` for the owner's newsletter items with that `external_id` that have no pending `gmail_sync_changes` row (on conflict do nothing). For `p_unread`: delete the matching rows under the same conditions. The worker reduces history to one final state per message, so an id appears in one list only; if both, unread wins. Skipped = ids with a pending row or not stored.

## pgTAP coverage

Columns and types; RLS on and no grants; item insert queues only for newsletters with sync on; read and unread queue latest state into one row; Mark all read queues each newsletter; reject and disconnect leave no rows and raise no error; `connect_gmail` with `gmail.modify` sets `sync_enabled_at` and queues the catch-up once (second call does not re-queue); read-only grant clears it; `gmail_apply_read_states` marks read/unread, skips pending rows, does not queue echoes, refuses `authenticated`.
