# Data model: item menu and public newsletter sharing

## newsletter_shares (new)

| Column | Type | Rules |
| --- | --- | --- |
| `token` | text, primary key | `^[0-9a-f]{64}$`; made by `share_newsletter` |
| `item_id` | uuid, unique, not null | references `items(id)` on delete cascade; a newsletter item of `owner_id` |
| `owner_id` | uuid, not null | references `auth.users(id)` on delete cascade |
| `created_at` | timestamptz, not null | default `now()` |

- One live link per newsletter (unique `item_id`). No row = not shared.
- Lifecycle: created by `share_newsletter(item)` (returns the existing token if any); deleted by the owner (Stop sharing), or by cascade when the item goes (reject sender, Gmail disconnect, account deletion).
- Row-level security: owners select and delete their own rows; no direct insert or update; anon has no table access.
- Contract: `packages/contracts/schemas/newsletter-share.schema.json` (`x-db.table: newsletter_shares`), x-version 1.0.0; contract `VERSION` 4.10.0.

## Read model for the public page (function result, not a table)

`shared_newsletter(p_token)` returns at most one row: `sender_name` (sender display name or address), `subject` (item title), `sent_at` (item `published_at`), `html` (cleaned body).

## Existing entities used

- `newsletter_senders.status = 'rejected'` (stop following), whose trigger deletes the sender's items, bodies and, through the cascade, links.
- `gmail_accounts.email` and `auth.users.email`: the addresses removed from the public copy.
