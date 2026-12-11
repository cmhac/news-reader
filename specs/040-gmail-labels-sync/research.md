# Research: Sync newsletter labels and read state to Gmail

Sources checked Dec 11, 2026.

## R1. Which permission, and does it change Google's view of the app?

- **Decision**: ask for `https://www.googleapis.com/auth/gmail.modify` alone on new connections; keep accepting connections that hold only `gmail.readonly`.
- **Rationale**: Google's Gmail scope list classes both `gmail.readonly` and `gmail.modify` as restricted ([Choose Gmail API scopes](https://developers.google.com/workspace/gmail/api/auth/scopes)), so the app (In production, unverified, 100-user cap) is in the same position as today. `gmail.modify` covers reading, so `readonly` is not needed beside it. `messages.batchModify` needs `gmail.modify` (or full mail access) ([batchModify](https://developers.google.com/workspace/gmail/api/reference/rest/v1/users.messages/batchModify)); `history.list` works with either ([history.list](https://developers.google.com/workspace/gmail/api/reference/rest/v1/users.history/list)). The scope was added to the consent screen's Data Access list on Dec 11 (saving did not require the verification justification fields).
- **Alternatives**: `gmail.labels` (non-sensitive) can create labels but cannot change messages' labels or read state; full `mail.google.com` (more than needed, includes deletion).

## R2. One tap to upgrade

- **Decision**: "Turn on" calls the existing `connectGmail` path with two extra Google parameters: `include_granted_scopes=true` and `login_hint=<connected address>`, plus `access_type=offline` and `prompt=consent` as today. A session flag (`gmail-intent` = `sync`) tells the return handler this was an upgrade, so the message says "Gmail syncing is on" or "Gmail syncing was not turned on" instead of the sign-in wording.
- **Rationale**: Google's web-server OAuth guide documents `include_granted_scopes` for incremental authorization (the new grant also covers scopes granted before) and `login_hint` to pre-select the account ([OAuth 2.0 for web server apps](https://developers.google.com/identity/protocols/oauth2/web-server)). Supabase passes `options.queryParams` through to Google, which the app already relies on for `access_type` and `prompt`. `prompt=consent` stays so Google returns a refresh token every time (spec 015).
- **Alternatives**: a confirmation sheet before Google (one more tap, against SC-003); a full disconnect and reconnect (loses senders and stored mail).

## R3. Knowing what the grant holds

- **Decision**: `saveConnection` reads the granted scope list from Google's tokeninfo answer (already fetched) and passes the Gmail scopes it finds to `connect_gmail`. It accepts a grant with `gmail.readonly` or `gmail.modify`. `connect_gmail` stores the scopes in `google_tokens.scopes` (as today) and sets `gmail_accounts.sync_enabled_at = now()` when `gmail.modify` is present and the column was null, or clears it when absent.
- **Rationale**: the client cannot read `google_tokens` (no grant), but it already reads `gmail_accounts`, and the worker lists accounts from it; one nullable timestamp tells both "can sync, and since when". A cancelled upgrade never reaches `connect_gmail` (no tokens), and an unticked box re-saves a read-only grant, which keeps the connection exactly as before (FR-006).
- **Alternatives**: a view over `google_tokens` (another object for one boolean); checking scopes in the worker on every run (an extra call per reader).

## R4. How app read changes reach the worker

- **Decision**: database triggers fill `gmail_sync_changes`, one row per (reader, item), upserted so only the latest wish is kept:
  - `items` after insert, newsletter platform, reader's `sync_enabled_at` set: `add_label = true`, `want_read = null` (arrival state left alone, Q4 A).
  - `reader_item_state` after insert: `want_read = true`; after delete: `want_read = false`; only for newsletter items, sync enabled, item still present.
  - `connect_gmail`, when sync becomes enabled: queue every stored newsletter of the reader with `add_label = true` and `want_read` = its app state (Q3 A).
- **Rationale**: every path that changes read state (opening, the read queue, Mark all read, its Undo, Mark unread) already writes `reader_item_state` through RLS or the `mark_all_read`/`mark_items_unread` functions, so triggers cover them all with no client change. Keeping one row per item makes "latest wins" and "toggle five times, send once" (spec US2 scenario 3) automatic.
- **Alternatives**: client calls a "queue change" function (every path must remember it); worker diffs app state against Gmail each run (a Gmail read per message, far more quota).

## R5. Rejected senders and disconnect

- **Decision**: no extra code. Rejecting a sender deletes its items (trigger `newsletter_senders_after_update`), disconnect deletes all newsletter items; `gmail_sync_changes.item_id` references `items` with `on delete cascade`, so pending changes vanish (FR-017). The `reader_item_state` delete trigger checks that the item still exists, so a cascade does not queue a "mark unread" for an item being deleted.
- **Rationale**: in Postgres, rows removed by a foreign-key cascade are deleted after the parent row, so the parent is no longer visible to the child's trigger; the existence check is the guard. A pgTAP test proves it.

## R6. Echo suppression and "the app wins" (Q2 B)

- **Decision**: the worker applies Gmail-side read changes through `gmail_apply_read_states(owner, read_ids, unread_ids)` (security definer, service role only). It sets a transaction-local setting `news_reader.gmail_origin = on` that the `reader_item_state` triggers check, so these changes are not queued back to Gmail. It skips messages that have a pending row in `gmail_sync_changes` (an app change not yet applied wins) and messages not stored as newsletters for that reader.
- **Rationale**: without suppression a Gmail read would bounce back as a queued change. Our own batch changes also appear in Gmail's history; applying them back is a no-op when no newer app change exists, and when one exists its pending row makes the worker skip it.
- **Alternatives**: comparing timestamps (Gmail history records carry no time).

## R7. Gmail calls and costs

- **Decision**: labels via `GET /labels` (1 unit) and `POST /labels` (5); changes via `POST /messages/batchModify` (50 units, up to 1,000 ids) grouped by identical (add, remove) label sets, and `POST /messages/{id}/modify` (5 units) only as a fallback when a batch is refused with 400 or 404, to find and drop the missing messages. `history.list` asks for `messageAdded,labelAdded,labelRemoved`.
- **Rationale**: costs from Google's quota page ([Usage limits](https://developers.google.com/workspace/gmail/api/reference/quota)); per-user limit 6,000 units/minute; the worker budgets 5,000 (spec 022). A reader's typical run has 0-3 batch calls. The 1,000-id limit is from the batchModify reference.
- **Alternatives**: `threads.modify` (would change other messages in a thread, against FR-013).

## R8. The label

- **Decision**: one label per reader named "News reader" (Q1 A), created with `labelListVisibility = labelShow` and `messageListVisibility = show`. Its id is kept in `gmail_accounts.label_id`. Each run that has label work lists labels once: id found → use it (a rename by the reader is kept); id missing → look for a label named "News reader"; none → create it; a create conflict (409) → list again and take the one with that name.
- **Rationale**: an id survives renames; the name lookup avoids duplicates if the id was lost.

## R9. Failure handling

- **Decision**: the queue step runs after ingest in its own `try`. Rate limits and server errors stop the step for this run (rows stay, retried next run); a message Gmail no longer has is dropped; any other refusal of one message increments `attempts` and the row is dropped after 5 attempts with a log line; a revoked grant uses the existing reconnect path (spec 019) and rows wait. Applied rows are deleted with `queued_at=eq.<value read>`, so a change made meanwhile survives.
- **Rationale**: FR-015 (never stop ingest), FR-017, and the spec 019 rule of logging Google's reason without retry storms.

## R10. Where Gmail-side changes are read

- **Decision**: only in the steady history path (the reader's position is a Gmail history id). During a backlog (`w:` position) or after an expired history id, Gmail-side read changes from that gap are not imported.
- **Rationale**: history is the only cheap source of label changes. Backlogs are rare (first connect, long outages); the app-side state then simply stays as it was, and the next app change is pushed as usual. Documented in quickstart and the spec's edge cases via the catch-up rule.
