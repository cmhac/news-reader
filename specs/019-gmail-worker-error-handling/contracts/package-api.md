# Package API changes: news_reader_gmail_newsletters

## gmail.py

- `GmailErrorDetail` (frozen dataclass): `kind`, `status`, `reason`, `message`, plus `line()` that returns the rendered text (500 characters at most).
- `GmailRequestError(detail)`: other refusals. `str()` is `detail.line()`; `.detail` and `.status` are available.
- `GoogleUnavailable(message, retry_after_seconds=None, detail=None)`: now also raised for 403 with a rate or daily limit reason.
- `GmailAuthRefused(detail)` (new): a 401 answer.
- `GmailClient.get_message` still returns `None` on 404, now decided on `.status` instead of string matching.

## sync.py

- `sync_reader(..., stats: ReaderStats | None = None)`: uses the given stats when passed. Saves progress on a stop, then re-raises.
- `ReaderStats.skipped_errors: int`.
- `SkipLimitReached` (new): raised when `GMAIL_MAX_SKIPPED_ERRORS` is passed.

## settings.py

- `GmailSettings.max_skipped_errors` from `GMAIL_MAX_SKIPPED_ERRORS` (default 20, 1 to 1000).

## Log lines

- Skip: `skipped message <id> for reader <short>: <detail line>; reprocess_position=w:<ms>`
- Reader summary: `reader <short>: <status> seen=… stored=… pending=… skipped=… skipped_errors=…`, followed on a stop by `reader <short> stopped: <detail line>`.
