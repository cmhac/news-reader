# Research: Gmail newsletter ingest

## D1. Reading Gmail
**Decision**: Plain REST with `httpx`: `users.getProfile` (address and current history id), `users.messages.list` (query), `users.history.list` (new mail since a history id, `historyTypes=messageAdded`), `users.messages.get` with `format=full` (headers, body parts, attachment ids) and `users.messages.attachments.get` for attached images. Scope `gmail.readonly` only.
**Rationale**: four small calls; a Google client library adds weight and hides the transport we need to fake. **Alternatives**: `google-api-python-client` (heavy, sync); IMAP (needs a different scope).

## D2. Where new mail starts
**Decision**: `gmail_accounts.history_id` is the position. First run: list with query `newer_than:30d -in:spam -in:trash -in:sent -from:me`, process oldest first, then store the profile's history id. Later runs: `history.list` from the stored id, collecting added message ids. If Google answers 404 (the id is too old), treat it as a first run for the window since `last_sync_at` (at most 30 days). Google documents that a history id is typically valid for at least a week and that a 404 means do a full sync ([sync guide](https://developers.google.com/gmail/api/guides/sync)).
**Rationale**: steady-state cost is one call plus one get per new message. **Alternatives**: date query every run (re-reads everything inside the window).

## D3. Credentials
**Decision**: `GoogleAccess` protocol, one async method `access_token(owner_id) -> str`, raising `GrantRevoked` when Google refuses the refresh as revoked or expired and `GoogleUnavailable` for outages. Spec 015 provides the real implementation (reads the Vault token, exchanges it); this package tests against a fake and wires the real one in `runner.py` once 015's package exists (a task that depends on 015).
**Rationale**: keeps 016 testable and mergeable independently. **Alternatives**: duplicating the exchange here (two copies of secret handling).

## D4. Backfill and caps
**Decision**: per reader per run, at most 150 messages fetched in full (`GMAIL_MAX_MESSAGES_PER_READER`, default 150). A first run or a 404 recovery goes oldest first; the stored position moves only to the last fully processed message, so the next run continues. `history_id` is advanced to the profile's history id only when the backlog is empty. Progress while backlogged is kept in `last_sync_at` (the received time of the last processed message).
**Rationale**: bounded run time with no extra tables. **Alternatives**: a cursor table (needs a contract change).

## D5. Run limits and overlap
**Decision**: run deadline 8 minutes (`GMAIL_RUN_DEADLINE_SECONDS`); the loop stops starting new readers or messages past it and exits 0. Overlap: Render documents no overlap guarantee that I could confirm (only a community reply says a late run waits for the previous one), so safety rests on idempotency: item inserts treat a duplicate as "already stored", body and image writes happen only for rows this run inserted, and sender upserts use `on conflict do nothing`. A duplicate run wastes work but corrupts nothing.
**Alternatives**: a lease table or advisory lock (needs a contract change; revisit if double runs are seen).

## D6. Newsletter detection
**Decision** (FR-003): a message is a candidate if any rule fires, evaluated in this order, which also sets `detected_as`:
1. sending domain or `From` domain ends with a platform domain: `substack.com` → `substack`; `beehiiv.com` → `beehiiv`; `ghost.io`, `buttondown.email`, `convertkit.com`, `kit.com`, `mailchi.mp`, `substackcdn.com` → `other`;
2. `List-Id` header present → `other`;
3. the word `newsletter` (case-insensitive) in the sender name, the subject or any header value → `keyword`;
4. body markers in the plain-text or HTML text (tags stripped in memory): `newsletter`, `view in browser`, `view this email in your browser`, `view online`, `read online` → `keyword`.
`List-Unsubscribe` and Gmail category labels are not read. The platform list is one constant in `detect.py`; changing it is a reviewed code change.
**Rationale**: matches the spec and Chris's Dec 9 direction; deterministic and testable. **Risk**: body markers may over-match receipts that say "view online"; a false candidate only creates a pending sender the reader can reject, and stores nothing. The list is revisited after Chris's first real run.

## D7. What an item holds
**Decision**: `external_id` = Gmail message id; `title` = subject (or `(no subject)`), capped at 3000; `description` = first 300 characters of the plain text with whitespace collapsed; `url` = `https://mail.google.com/mail/u/0/#all/<message id>` (a stable "open in Gmail" link); `image_url` empty; `published_at` = Gmail `internalDate`; `feed_time` is set by the database rule (never later than first seen). Body HTML: the `text/html` part, else the plain text escaped inside a `<pre>`-free paragraph structure. Limits: HTML above 2 MiB is replaced by a short "too large to show" HTML with the Gmail link; an attached image above 2 MiB, or more than 10 MiB of images in one mail, is skipped and counted; remote images are never fetched.
**Rationale**: the contract requires an http(s) `url`; a Gmail link always exists. **Alternatives**: the first "view in browser" link in the body (fragile, tracking redirects).

## D8. Images
**Decision**: attached parts with `Content-ID` or `inline`/`image/*` disposition are downloaded with `attachments.get` and uploaded to the private bucket `newsletter-images` at `<owner_id>/<item_id>/<n>`, with a `newsletter_images` row keeping `content_id` so the display layer can resolve `cid:` references. Remote `<img src="http...">` are untouched and never requested.
**Rationale**: constitution VIII and the reader's privacy (no tracking pixels fired). **Alternatives**: none stored (inline images would break).

## D9. Sender commands
**Decision**: `gmail-newsletters senders list --reader <id>`, `senders approve <sender id>...`, `senders reject <sender id>...`: PostgREST updates of `status` and `decided_at` with the service role. Rejection relies on the existing database rule that deletes that reader's mail from a rejected sender.
**Rationale**: FR-016 and Chris's Dec 9 answer (run by this thread). **Alternatives**: a screen (later feature).

## D10. Approved-sender backfill (FR-009)
**Decision**: at the start of each reader's sync, senders with `status = approved` and `decided_at` later than the account's previous run start are looked up with `from:<address> newer_than:30d`; their messages go through the normal build and store path. The run start time, not the finish time, becomes the next watermark, so an approval during a run is picked up on the next one.
**Rationale**: no new column. **Alternatives**: re-scan all approved senders every run (wasteful).

## D11. Errors and run log
**Decision**: one `worker_runs` row per pass (service `gmail`); per-reader outcomes are written into the run's `error_summary` as `reader <short id>: <outcome>` lines (ids only), counts into `items_seen` and `items_written`. `GrantRevoked` → set `needs_reconnect_since` and skip; any other exception on a reader or message is caught, passed to `DbErrorHandler`, and the loop continues. No subject, address, body or token text enters any message (the error handler already redacts configured secrets; the sync code never formats mail content into exceptions).
