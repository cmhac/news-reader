# Data model: Link email previews to Gmail

No storage change. Spec 052's `newsletter_previews` table (contract `packages/contracts/schemas/newsletter-preview.schema.json`) already holds what is needed.

## SenderPreview (client type, `apps/client/src/data/sendersApi.ts`)

| Field | Source | Rule |
| --- | --- | --- |
| id | newsletter_previews.id | unchanged |
| subject | newsletter_previews.subject | unchanged |
| snippet | newsletter_previews.snippet | unchanged |
| received_at | newsletter_previews.received_at | unchanged |
| message_id | newsletter_previews.message_id | new in the client select; Gmail API id, 1-64 characters (contract) |

## Gmail message link (derived, never stored)

- `url`: `https://mail.google.com/mail/?authuser=<encodeURIComponent(connection.email)>#all/<encodeURIComponent(message_id)>` (research R1).
- `label`: "Open in Gmail"; accessible name "Open in Gmail: <subject or (no subject)>".
- Not built when there is no connection or the message id is empty (the link is left out).
