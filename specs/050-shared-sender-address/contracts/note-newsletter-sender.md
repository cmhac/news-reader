# Database function: note_newsletter_sender

Finds or creates a reader's newsletter sender for one address and sender name. Called by the Gmail worker (service role) through PostgREST: `POST /rest/v1/rpc/note_newsletter_sender`.

## Arguments

| Name | Type | Notes |
| --- | --- | --- |
| `p_owner_id` | uuid | the reader |
| `p_address` | text | lower-case From address |
| `p_display_name` | text, nullable | From name as decoded; trimmed and cut to 200 characters; empty becomes null |
| `p_detected_as` | text | `sender_detected_as` value, used only when the sender is created |

## Result

A JSON object: `{"sender": <newsletter_senders row>, "created": true|false}`. `created` is true only when this call inserted the row (a new sender, waiting for review).

## Rules

- Matching uses the generated `name_key` (case ignored, spaces trimmed and collapsed; no name matches only no name).
- Never changes an existing row: not its name, detection, status or anything else.
- Execute is granted to `service_role` only; `anon` and `authenticated` cannot call it.
