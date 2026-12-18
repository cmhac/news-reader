# Data model: Saved newsletters

## reader_saved_items (new table)

| Column | Type | Rules |
| --- | --- | --- |
| owner_id | uuid | references `auth.users` on delete cascade; must be the caller and the item's owner |
| item_id | uuid | references `items` on delete cascade; must be a newsletter |
| created_at | timestamptz | default now(); the saved time (Saved page order) |

- Primary key `(owner_id, item_id)`: one mark per reader and newsletter.
- Index `(owner_id, created_at desc, item_id desc)` for the Saved page.
- Row-level security: select, insert, delete for the owner only; no update. Insert checks the item is the caller's own newsletter.
- After delete: when the item is a newsletter whose sender is not approved, the item is deleted (security definer function).

## Views

- `reader_items`: everything `feed_items` had (same columns, same order), plus `saved_at timestamptz` (null when not saved) and `sender_followed boolean` (false only for a newsletter whose sender is not approved).
- `feed_items`: `reader_items` where `sender_followed`; same columns plus `saved_at`, `sender_followed` appended.
- `saved_items`: `reader_items` where `saved_at is not null`.

All `security_invoker`, `select` granted to `authenticated` only.

## Changed rule

`newsletter_senders_after_update`: when a sender is rejected or its approval undone, its items are deleted except those the reader saved; a running quick fetch stops as before.

## State

Not saved → (Save) → saved → (Unsave) → not saved; if the sender is not followed, Unsave deletes the newsletter (after the reader confirms). Read and hidden state are independent.

## Contract

- New schema `reader-saved-item` (x-db `reader_saved_items`) 1.0.0.
- `feed-entry` gains optional `saved_at` (date-time or null) and `sender_followed` (boolean; absent means true); minor bump.
- `packages/contracts/VERSION` minor bump.
