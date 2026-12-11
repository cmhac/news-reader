# Data model: Improve the newsletter senders page

## NewsletterSender (table `public.newsletter_senders`, schema `newsletter-sender.schema.json`)

Existing fields unchanged. Two new nullable fields (schema x-version 1.1.0 → 1.2.0, contract `VERSION` 4.0.0 → 4.1.0, minor: additive):

| Field | Type | Rules | Written by | Read by |
| ----- | ---- | ----- | ---------- | ------- |
| `latest_message_id` | text, null | 1–998 characters, no `<` `>` or whitespace at the ends; null until a message with a Message-ID header is seen after this feature | Gmail worker (service role) | the reader (select, own rows by RLS) |
| `latest_message_at` | timestamptz, null | Gmail received time of that message; set together with `latest_message_id` | Gmail worker | the reader |

- Readers get no update privilege on either column (the column grants stay `status`, `always_load_remote_images`).
- A database check keeps the pair consistent: both null or both set.
- No backfill (FR-004b). Senders deleted with Gmail disconnect take their reference with them.

## Mail link (client only, not stored)

`{ service: string; label: string; url: string }` from `mailLink(sender, connection)`:

- `service`: "Gmail"; `label`: "Open in Gmail" for the Gmail provider.
- `url`: `https://mail.google.com/mail/?authuser=<email>#search/<encoded query>`, query `rfc822msgid:<latest_message_id>` or, when null, `from:<address>`.
- Only built with a connection: without one the screen shows Connect Gmail and no rows.

## Search state (client only)

- `q`: the address's `?q=` value; trimmed for matching; empty means no search.
- Derived: per group, the senders whose display name or address contains `q` (case-insensitive), and the counts.
