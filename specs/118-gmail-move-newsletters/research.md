# Research: moving newsletters out of the inbox

Google's pages were read on Dec 23, 2026.

## R1. What a move is

- **Decision**: Add the News reader label and remove `INBOX`, in the same `messages.batchModify` call that removes `UNREAD`.
- **Rationale**: Google's [filter guide](https://developers.google.com/workspace/gmail/api/guides/filter_settings) describes removing `INBOX` as "Archive the email (skip the inbox)". Its [labels guide](https://developers.google.com/workspace/gmail/api/guides/labels) says `INBOX` can be applied by hand and that labels exist on messages, not threads.
- **Alternatives**: `threads.modify` would also move replies and other mail in the conversation (breaks FR-007). Gmail filters would be instant, but need `gmail.settings.basic`, another [restricted permission](https://developers.google.com/workspace/gmail/api/auth/scopes).

## R2. Finding older newsletters that are still in the inbox

- **Decision**: List message ids with `in:inbox`, no older than the reader's oldest stored newsletter, and let the database queue the ones that match a stored newsletter from an approved sender.
- **Rationale**: Only mail in the inbox at that moment is touched, so archived, trashed and spam mail gets no label or read change. Cost is 5 units per 500 messages ([quota page](https://developers.google.com/workspace/gmail/api/reference/quota)).
- **Alternatives**: Queuing every stored newsletter would write the label onto mail the reader archived or Gmail put in Spam (breaks FR-008). Asking for each message's labels costs 20 units each.
- The shared listing stops at 5,000 ids, so this step passes its own higher limit (50,000).

## R3. Moving once

- **Decision**: The wish is set only by a newsletter arriving or by the one-time clear-out. Reading or marking unread in the app never sets it.
- **Rationale**: The queue row is deleted once applied, so a newsletter the reader puts back is left alone (FR-009).

## R4. Turning off while a run is in progress

- **Decision**: Turning off clears the wish on waiting rows. The worker also asks the database whether the switch is still on just before each group that leaves the inbox. The clear-out passes the turn-on time it started from, and the database ignores it if that has changed.
- **Rationale**: The worker reads accounts at the start of a run that can last minutes (FR-010).

## R5. Losing the permission

- **Decision**: When a reader's grant drops to read-only (`sync_enabled_at` becomes null), a trigger turns the switch off.
- **Rationale**: After allowing changes again the switch must be off until they turn it on (User Story 4). A connection that merely needs reconnecting keeps `sync_enabled_at`, so the choice is kept.

## R6. Who may change it

- **Decision**: A `set_move_newsletters(boolean)` function that acts on the caller's own row. Readers have no update right on `gmail_accounts`, and that stays.
