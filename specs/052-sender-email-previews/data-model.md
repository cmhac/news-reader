# Data model: sender email previews

## newsletter_previews (new, reader-owned)

| Column | Type | Rules |
| --- | --- | --- |
| id | uuid | primary key, default `gen_random_uuid()` |
| owner_id | uuid | not null, references `auth.users` on delete cascade |
| sender_id | uuid | not null, references `newsletter_senders(id)` on delete cascade |
| message_id | text | not null, Gmail message id, 1 to 64 characters; unique with `sender_id` |
| subject | text | not null, at most 300 characters ('' when the email has none) |
| snippet | text | not null, at most 200 characters, plain text |
| received_at | timestamptz | not null |
| created_at | timestamptz | not null, default `now()` |

- Row-level security: `select` for `authenticated` where `owner_id = auth.uid()`. No insert, update or delete for readers.
- Index: `(sender_id, received_at desc)`.
- At most 5 rows per sender (kept by `note_newsletter_preview`).

## newsletter_senders (changed)

| Column | Type | Rules |
| --- | --- | --- |
| previews_filled_at | timestamptz null | Set by the worker after it filled the sender's previews from the lookback window; cleared when the sender returns to `pending` |

## Lifecycle

```text
pending sender  --worker sees a candidate--> preview saved (newest 5 kept)
pending --approve/reject--> previews deleted (trigger)
approved/rejected --Undo to pending--> previews_filled_at cleared, refilled next run
sender deleted (disconnect, account deletion) --> previews deleted (cascade)
```
