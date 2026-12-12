# Contract: previews in the database

## `note_newsletter_preview(p_sender_id uuid, p_message_id text, p_subject text, p_snippet text, p_received_at timestamptz) returns boolean`

Service role only. Saves one preview for a waiting sender.

- Returns `false` and saves nothing when the sender does not exist or is not `pending`.
- Trims `p_subject` to 300 and `p_snippet` to 200 characters; null becomes ''.
- A repeat of the same `(sender, message)` changes nothing.
- Afterwards the sender keeps only its 5 newest previews by `received_at`.
- Returns `true` when the preview is among the kept ones.

## Triggers on `newsletter_senders`

- After an update that moves `status` away from `pending`: delete the sender's previews.
- Before an update that moves `status` to `pending`: set `previews_filled_at` to null.

## Reader access (PostgREST)

`GET /newsletter_previews?select=id,subject,snippet,received_at&sender_id=eq.<id>&order=received_at.desc&limit=5` returns only the caller's rows.

## Worker store (`GmailStore`)

- `note_preview(sender_id, message_id, subject, snippet, received_at) -> None`
- `senders_needing_previews(owner_id, limit) -> list[Sender]`: pending, `previews_filled_at` null, newest first
- `mark_previews_filled(sender_id) -> None`
