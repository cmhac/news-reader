# Research: Preview recent emails from waiting senders

## R1. Where previews come from

- **Decision**: The Gmail worker saves a preview whenever it handles a newsletter-looking message whose sender is waiting; the snippet is Gmail's own `snippet` field of the message resource, HTML-unescaped and cut to 200 characters.
- **Rationale**: The worker already fetches each candidate with `format=full`, which includes `snippet` ("A short part of the message text", [Gmail API users.messages](https://developers.google.com/workspace/gmail/api/v1/reference/users/messages)), so a preview costs no extra Gmail call. Gmail's snippet is plain text with HTML entities, so it needs `html.unescape` and no HTML parsing.
- **Alternatives**: Deriving the first line from the HTML body (more code, may pick up "View in browser" boilerplate); reading Gmail live from the client (rejected in clarify Q1).

## R2. Keeping only 5, and deleting on decisions

- **Decision**: A service-role function `note_newsletter_preview` inserts only while the sender is `pending`, ignores a repeat of the same Gmail message, then deletes that sender's previews beyond the 5 newest by received time. An `AFTER UPDATE OF status` trigger on `newsletter_senders` deletes a sender's previews when its status leaves `pending`; a `BEFORE UPDATE` trigger clears `previews_filled_at` when a sender returns to `pending` (Undo), so the worker fills it again. Sender deletion (Gmail disconnect, account deletion) cascades.
- **Rationale**: Rules in the database hold no matter which path changes a status (client, Reject all, the worker CLI). One function keeps the cap atomic.
- **Alternatives**: Client-side deletes (miss CLI paths); worker-side trimming (a race between runs).

## R3. Filling senders already waiting (clarify Q2)

- **Decision**: After the main pass (only when not capped and time remains), the worker takes up to 10 waiting senders per reader with `previews_filled_at` null, lists `from:<address> newer_than:<lookback>d` plus the base newsletter query, handles the newest 10 messages through the normal path (oldest of them first), then sets `previews_filled_at`. A pacing stop leaves the marker unset so the next run continues.
- **Rationale**: Reuses detection and the per-name sender match from spec 050, so a message from another name on the same address files under its own sender. Ten reads cover five matches in the common case and keep quota use small (at most about 600 units per sender).
- **Alternatives**: Fill only on new mail (rejected in Q2); a separate fill job (more moving parts).

## R4. Loading in the client

- **Decision**: The caret's first open queries `newsletter_previews` for that sender (select id, subject, snippet, received_at; order received_at desc; limit 5). Loading shows a skeleton line; failure shows "Recent emails did not load." with Try again; zero rows shows "No recent emails to show yet."
- **Rationale**: Most readers never open most lists; one small query per open keeps the senders list load unchanged.
- **Alternatives**: Embedding previews in the senders list query (heavier list load for every visit).

## R5. Removing the Gmail link

- **Decision**: Delete `senders/mailLink.ts` and its uses; stop selecting `latest_message_id` in the client. The database columns and the worker's `note_latest_message` stay (the spec allows it; removing them is a separate contract change with no reader benefit).

## R6. Wording

- **Decision**: Page intro per FR-009. Privacy policy "What we store" gains: "While a sender waits for your decision, the app keeps the subject, time and first line of up to five of its newest emails so you can review them; they are deleted as soon as you approve or reject the sender." Landing: "Only their newsletters are kept, for you alone, plus a short preview while you decide; other mail is never stored." Constitution VIII gains the exception (3.3.0).
