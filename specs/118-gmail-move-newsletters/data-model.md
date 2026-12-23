# Data model

## gmail_accounts (contract `gmail-account` 1.3.0 → 1.4.0)

| Field | Type | Meaning |
| --- | --- | --- |
| `move_newsletters_since` | timestamptz, null | When the reader turned moving on. Null means off (the default). |
| `inbox_cleared_at` | timestamptz, null | When the one-time clear-out for this turn-on finished. Null while it is still to do. |

Rules: `inbox_cleared_at` is null whenever `move_newsletters_since` is null. Both become null when `sync_enabled_at` does.

States: off → (turn on) on, clear-out waiting → (worker) on, cleared → (turn off) off.

## gmail_sync_changes (contract `gmail-sync-change` 1.0.0 → 1.1.0)

| Field | Type | Meaning |
| --- | --- | --- |
| `leave_inbox` | boolean, default false | Take the message out of the inbox. Only set together with `add_label`. |

Set by: a newsletter arriving while moving is on; the clear-out. Cleared by: turning moving off. Never set by reading or marking unread in the app.
