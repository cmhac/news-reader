# Gmail newsletter ingest

A one-shot worker, run every 10 minutes, that turns a reader's newsletters in their own Gmail into items. For readers who allowed changes, it then sends the app's waiting changes to Gmail: the News reader label, read or unread, and, only for readers who turned that on in Settings, taking approved newsletters out of the inbox (specs 040 and 118). It never sends or deletes mail and never touches Spam or Trash.

```bash
uv run gmail-newsletters run                       # one pass over every connected reader
uv run gmail-newsletters senders list --status pending
uv run gmail-newsletters senders approve <sender id> ...
uv run gmail-newsletters senders reject <sender id> ...   # deletes that sender's stored mail
```

## What it stores, and what it never does

- Mail is stored only for senders the reader approved, as the reader's own item with the email's HTML body and images attached to the email. Nothing is deleted on a schedule; rejecting a sender, disconnecting Gmail or deleting the reader removes it (database rules).
- A newsletter candidate from a sender with no decision creates a pending sender record (address, display name, how it was detected) and a text-only preview of the email: Gmail message id, subject, Gmail's short snippet (at most 200 characters) and received time, so the reader can review examples (spec 052). The database keeps only the sender's 5 newest previews and deletes them as soon as the sender is approved or rejected, or deleted. Everything else, including personal mail and receipts, writes nothing.
- Senders that were already waiting get their previews filled once, from the lookback window: after the main pass, up to 10 waiting senders per reader, the newest 10 messages each (`from:<address>`), then `newsletter_senders.previews_filled_at` is set. A sender sent back to waiting (Undo) is filled again.
- It never downloads remote images, follows links or clicks anything in an email.
- Logs and run records carry reader short ids and counts only. Never a subject, address, body or token.

## How it decides what is a newsletter

Any one of these, checked in this order; the first that matches sets the sender's label (`detected_as`): (1) the sender (or return path) is on the platform list in `detect.py` (Substack → `substack`, beehiiv → `beehiiv`, Ghost, Buttondown, ConvertKit, Mailchimp campaigns → `other`); (2) the word "newsletter" anywhere in the From address → `address` (spec 020); (3) a `List-Id` header → `other`; (4) the word "newsletter" in the sender name, subject or headers → `keyword`; (5) a body marker ("newsletter", "view in browser", "view online", "read online") → `keyword`. `List-Unsubscribe` and Gmail categories are not used. Change the list in `detect.py` through a reviewed change.

## How it finds mail

The reader's `gmail_accounts.history_id` is the position. First run: the last 30 days, oldest first. Later runs: Gmail history since the position. If Gmail no longer has that history, or too much arrived at once, it falls back to a window query. While a backlog is larger than the per-run cap the position is stored as `w:<milliseconds>` (the received time reached) and the next run continues from there; a message at the boundary may be read twice, which is harmless because items are stored once. A sender approved since the last run gets its last 30 days imported.

## Configuration (names only; set in Render's settings, never in the repo)

`SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `POLLER_CONTACT` (worker-core); `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` (the token exchange from spec 015); optional `GMAIL_MAX_MESSAGES_PER_READER` (150, at least 5), `GMAIL_RUN_DEADLINE_SECONDS` (480), `GMAIL_LOOKBACK_DAYS` (30), `GMAIL_MAX_HTML_BYTES` and `GMAIL_MAX_IMAGE_BYTES` (2 MiB), `GMAIL_MAX_SKIPPED_ERRORS` (20, 1 to 1000: refused messages one reader may skip in a run before it stops), `GMAIL_QUOTA_UNITS_PER_MINUTE` (5000, 100 to 6000: the pacing budget per reader, see below).

Exit codes: 0 pass completed (even if some readers failed; see the run log), 1 pass aborted, 2 invalid configuration or the token exchange is not installed (names only).

## Render cron

Schedule `*/10 * * * *`, command `uv run gmail-newsletters run`, same environment group as the other workers. The service block in `render.yaml` follows the news scheduler's (spec 014) container conventions and is added when that lands.

## A revoked connection

When Google refuses a reader's stored credential, the reader's `needs_reconnect_since` is set and the reader is skipped until it is cleared by reconnecting (spec 015). Other readers are unaffected.

## When Gmail refuses a request (spec 019)

Every refusal keeps Google's own detail, as one line in the log and in `pipeline_errors`: `gmail <kind> <status> <reason>: <message>`, at most 500 characters, never tokens or mail content.

- The first 429 or 403 `userRateLimitExceeded` / `rateLimitExceeded` for a reader in a run waits one minute (or Google's `Retry-After`, if longer) and repeats the request once (spec 022). A second one, a `dailyLimitExceeded`, a 5xx or a network failure stops the reader for this run as `google_unavailable`; the next run continues.
- 401 stops the reader as an `error` (recorded), without asking the reader to reconnect.
- Any other refusal of one message or image skips it for good, counted as `skipped_errors`, with a log line `skipped message <id> for reader <short>: <detail>; reprocess_position=w:<ms>`. After `GMAIL_MAX_SKIPPED_ERRORS` skips the reader stops as an `error`.
- A stop keeps progress: the position becomes `w:<received time of the last handled message>` and never moves backward. The reader's last sync time is left as it was, so an approved-sender backfill that did not run yet still runs on the next run. A refused image is skipped while its message is stored; a position reset does not bring the image back. The per-reader log line keeps the real counts.

To reprocess a skipped message on dev, set that reader's `gmail_accounts.history_id` to the logged `reprocess_position` by hand (with Chris's go-ahead). The next run lists mail from that time again; items already stored are not duplicated.

## Pacing (spec 022)

Gmail allows each user 6,000 quota units a minute ([quota page](https://developers.google.com/workspace/gmail/api/reference/quota)); a full message read costs 60, so an unpaced backlog import is refused after about 100 reads. Each reader gets its own pacer that keeps the reader under `GMAIL_QUOTA_UNITS_PER_MINUTE` (default 5,000) in any rolling 60 seconds, charging profile 1, history page 2, list page 5, message 60 and attachment 20 before each request. When the budget is spent it waits only until the oldest charge is a minute old. A wait that would end after the run deadline is not taken: the reader stops as capped (or `out_of_time` outside the message loop) with progress kept, and the next run continues. Day-to-day runs stay far under the budget and never wait.

The per-reader log line ends with `units=<quota units spent> waited=<whole seconds waited>s`.

## Position values

`history_id` holds a Gmail history id (digits) or `w:<ms>` while working through a backlog or after a stop.

## Token exchange wiring

The worker gets short-lived Gmail access through `news_reader_google_access` (spec 015) behind `ExchangeAdapter`, which maps that package's revoked, unavailable and other errors onto this worker's `GrantRevoked` and `GoogleUnavailable` with fixed messages. Until spec 015 is merged and added to this package's dependencies (convergence task T042), the command exits 2 and says the exchange is not installed.
