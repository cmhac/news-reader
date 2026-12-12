# Data model: Split newsletters that share one sender address

## newsletter_senders (changed)

| Column | Change | Notes |
| --- | --- | --- |
| `name_key` | new, `text not null`, generated always, stored | `lower(regexp_replace(btrim(coalesce(display_name, '')), '\s+', ' ', 'g'))`; `''` for no name |
| unique `(owner_id, address)` | removed | |
| unique `(owner_id, address, name_key)` | new | one sender per reader, address and normalised name |

Unchanged: `id`, `owner_id`, `address`, `display_name` (first-seen spelling, at most 200 characters), `detected_as`, `status`, `first_seen_at`, `decided_at`, `always_load_remote_images`, `latest_message_id`, `latest_message_at`, row-level security and column grants (readers update only `status` and `always_load_remote_images`), the reject trigger (deletes only this sender's items).

### Lifecycle

`pending` → `approved` | `rejected`, per sender row, as before. A new row for an existing address always starts `pending` (FR-009).

## items (unchanged)

Each newsletter item still belongs to exactly one sender through `sender_id`.

## Contract

`packages/contracts/schemas/newsletter-sender.schema.json`: adds `name_key` (`string`, `maxLength` 200, `readOnly`), `x-version` 1.3.0. `packages/contracts/VERSION` 4.7.0.
