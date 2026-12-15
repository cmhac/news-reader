# Research: Mark read in Gmail on arrival

## R1. Where "approved sender" is decided
- **Decision**: No new check. Newsletter items are only stored for approved senders (constitution VIII); pending senders keep text previews only, rejected senders store nothing. The `items` insert trigger therefore fires only for approved senders.
- **Alternatives**: Join `newsletter_senders.status = 'approved'` in the trigger. Rejected: redundant, and could race with the approval flow's backfill.

## R2. Where to set "read"
- **Decision**: In `items_gmail_sync()`, insert `want_read = true` with `add_label = true`. The worker's `label_changes` already maps this to add label + remove `UNREAD` in one `batchModify`.
- **Alternatives**: A worker step after ingest (more code and a second Gmail call); setting it in the client (wrong place, readers may be offline).

## R3. App read state
- **Decision**: Not touched. `want_read` is a Gmail wish only; `reader_item_state` is not written. Spec 086 stays true.

## R4. App change before the push
- **Decision**: The `reader_item_state` trigger upserts `want_read` with `queued_at = now()`, so a later read or unread in the app overwrites the arrival value (FR-004).

## R5. Sync turned on later
- **Decision**: Unchanged one-time catch-up (Gmail follows each stored item's app state). Arrival marking applies only to items stored while sync is on.

## R6. Echo loop
- **Decision**: None possible: the worker never reads read state from Gmail (spec 086), and `messagesAdded` history is unaffected by label changes.
