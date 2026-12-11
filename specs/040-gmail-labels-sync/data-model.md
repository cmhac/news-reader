# Data model: Sync newsletter labels and read state to Gmail

## gmail_accounts (changed)

| Field | Type | Notes |
| ----- | ---- | ----- |
| `sync_enabled_at` | timestamptz, null | Set by `connect_gmail` when the saved grant holds `gmail.modify`; null for a read-only grant. Readable by the owner (existing select policy); written only by `connect_gmail`. |
| `label_id` | text, null, 1-200 chars | Gmail id of the reader's "News reader" label, kept by the worker (service role). |

Contract: `gmail-account.schema.json` x-version 1.1.0 → 1.2.0.

## gmail_sync_changes (new)

One row per stored newsletter with a Gmail change still to make.

| Field | Type | Notes |
| ----- | ---- | ----- |
| `owner_id` | uuid, PK part | references `auth.users`, cascade |
| `item_id` | uuid, PK part | references `items`, cascade (reject and disconnect drop pending rows) |
| `message_id` | text, 1-2000 | the item's `external_id` (Gmail message id), copied when queued |
| `add_label` | boolean, default false | the label still has to be added |
| `want_read` | boolean, null | true = mark read, false = mark unread, null = leave as is |
| `queued_at` | timestamptz, default now() | updated on every upsert; used to delete only unchanged rows |
| `attempts` | smallint, default 0, 0-5 | refusals of this message; dropped at 5 |

Constraint: `add_label or want_read is not null`. RLS on, no grants to `anon` or `authenticated` (worker only). Index on `(owner_id, queued_at)`.

Contract: new `gmail-sync-change.schema.json` 1.0.0; `packages/contracts/VERSION` 4.1.0 → 4.2.0.

## State transitions (one row)

```text
(no row) --item stored, sync on--> {add_label: true, want_read: null}
(no row) --read in app--> {want_read: true}
{want_read: true} --Mark unread before the run--> {want_read: false}   (same row, queued_at bumped)
any --worker applied, queued_at unchanged--> (no row)
any --Gmail says message gone--> (no row)
any --refused, attempts < 5--> attempts + 1
any --item deleted (reject, disconnect)--> (no row, cascade)
```

## Functions

| Function | Caller | Does |
| -------- | ------ | ---- |
| `connect_gmail(token, gmail_email, token_scopes)` | reader | as before, plus sets/clears `sync_enabled_at`; on null → set, queues the catch-up |
| `gmail_apply_read_states(p_owner uuid, p_read text[], p_unread text[])` | worker (service role) | marks the reader's stored newsletters with those Gmail ids read or unread in the app, skipping items with a pending row; does not queue echoes; returns `(read int, unread int, skipped int)` |
| trigger `items_gmail_sync` | `items` after insert | queues the label for a new stored newsletter |
| trigger `reader_item_state_gmail_sync` | `reader_item_state` after insert or delete | queues the wanted read state |
