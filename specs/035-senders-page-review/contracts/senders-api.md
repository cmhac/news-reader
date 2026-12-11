# Contract: senders data interface changes (client and worker)

Extends spec 025's [senders-api.md](../../025-newsletter-screens/contracts/senders-api.md).

## Client (`apps/client/src/data/sendersApi.ts`)

- `SENDER_COLUMNS` adds `latest_message_id` (the `Sender` type gains it). `list()` and `sender(id)` return it. No other method changes; there is no client write to the new columns.
- `demoNewsletterApi()` gives most demo senders a sample `latest_message_id`, and at least one sender none (the `from:` case).

## Worker (`services/gmail/newsletters`)

- `ParsedMessage.message_id: str | None`: the first `Message-ID` header, trimmed, angle brackets stripped; `None` when missing, empty or longer than 998 characters.
- `GmailStore.note_latest_message(sender_id, message_id, received_at) -> None`: `PATCH /newsletter_senders?id=eq.<id>&or=(latest_message_at.is.null,latest_message_at.lt.<iso>)` with body `{latest_message_id, latest_message_at}`, `Prefer: return=minimal`. Newer wins; equal or older does nothing.
- `process_message`: after the sender is found or added, and before storing an approved sender's newsletter, calls `note_latest_message` when `message.message_id` is set. A failure there is a storage error like the others in the step.
