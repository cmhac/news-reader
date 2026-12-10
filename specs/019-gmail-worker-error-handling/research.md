# Research: Gmail worker error handling

## D1. Reading Google's error detail

- **Decision**: On any status of 400 or above, parse the body as Google's standard error JSON: `error.code`, `error.message`, `error.status` and `error.errors[0].reason`. Build a `GmailErrorDetail(kind, status, reason, message)`. If the body is not JSON, use a whitespace-collapsed excerpt of the text, or "no body". Render it as one line, `gmail <kind> <status> <reason>: <message>`, truncated to 500 characters.
- **Rationale**: Google's [error guide](https://developers.google.com/gmail/api/guides/handle-errors) says to tell 403 causes apart by the `reason` field. That field is exactly what the Dec 9 record lacked.
- **Alternatives**: logging the raw body (unbounded, and noisier); logging only `reason` (loses Google's explanation).

## D2. Classification

| Answer | Kind | Effect |
|---|---|---|
| 404 on a message fetch | gone | as today: message treated as deleted |
| 404 on `/history` | history expired | as today: time-based fallback |
| 429, 5xx, 403 with `userRateLimitExceeded` / `rateLimitExceeded` / `dailyLimitExceeded`, transport error | `GoogleUnavailable` | reader stops for the run, progress kept, no retry |
| 401 | `GmailAuthRefused` (new) | reader stops for the run, progress kept, recorded as an error |
| other 4xx on a message or attachment fetch | `GmailRequestError` | message skipped for good (or, for attachments, the image is skipped), counted, logged |
| other 4xx on profile, list or history | `GmailRequestError` | reader stops for the run, progress kept, recorded |

- **Rationale**: Chris chose skip-for-good with no retries until the 403 is diagnosed (clarification, Dec 9). Account-level answers (rate limits, 401) are never skipped, because skipping would lose mail.
- **Alternatives**: retry with backoff (deferred by Chris); treating 401 as a skip (would quietly skip up to the limit).

## D3. Progress on stop

- **Decision**: `sync_reader` tracks `last_ms`, the received time of the last fully handled message, in processing order (oldest first). On any exception escaping the message loop, it saves `w:<last_ms>` before re-raising, but only if at least one message was handled. It never moves the position backward: when the saved position is already a time marker newer than `last_ms`, it is left alone. The approved-sender backfill is not reached on a stop.
- **Rationale**: the existing time-marker form already lets the next run continue (`after:` query plus insert-ignore dedupe). No schema change is needed.
- **Alternatives**: a per-message progress table (contract change, not justified).

## D4. Reprocessing a skipped message by hand (dev)

- **Decision**: the skip log line includes `reprocess_position=w:<ms>`, where `<ms>` is the received time of the last message handled before the skipped one (or the run's starting floor if there was none). The runbook explains it: set `gmail_accounts.history_id` to that value for the reader on dev, and the next run lists from there. Stored items are not duplicated, because item inserts ignore existing Gmail ids (spec 016).
- **Rationale**: it meets Chris's ask ("logs sufficient for us to manually delete them so they're reprocessed") without new storage.

## D5. Skip limit

- **Decision**: new setting `GMAIL_MAX_SKIPPED_ERRORS`, default 20, range 1 to 1000. When a reader has already skipped that many messages for errors in the run, the next refusal stops the reader as an error, with progress kept.
- **Rationale**: a broken permission should not walk the whole inbox skipping mail for good.

## D6. Counts on stop

- **Decision**: the runner creates the `ReaderStats` and passes it into `sync_reader`, so the counts survive an exception. Stats gain `skipped_errors`. The per-reader log line adds `skipped_errors` and, when stopped, the error detail line.
- **Rationale**: the Dec 9 log line said `seen=0` after many fetches.
