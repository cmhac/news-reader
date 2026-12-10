# Package API changes: news_reader_gmail_newsletters

## pacing.py (new)

- `COSTS: dict[str, int]`: units per request kind (data-model.md).
- `class Pacer(budget, deadline, *, clock=time.monotonic, sleep=asyncio.sleep)`:
  - `async charge(units)`: waits as needed to stay within the budget. Raises `PacingDeadline` if the wait would end after the deadline.
  - `async pause(seconds)`: sleeps for a refusal wait, under the same deadline rule.
  - `units_spent`, `seconds_waited`.
- `class PacingDeadline(Exception)`.

## gmail.py

- `GmailClient(token, transport=None, timeout=30, pacer: Pacer | None = None)`: charges every request to the pacer, and waits and repeats once after the first rate-limit refusal (research D5).
- `GmailClient.units_spent`, `GmailClient.seconds_waited`: 0 without a pacer.

## sync.py

- `MailClient` gains the read-only properties `units_spent: int` and `seconds_waited: float`.
- `sync_reader` treats `PacingDeadline` as running out of time (research D4).

## runner.py

- Status `out_of_time` for a reader stopped by `PacingDeadline` outside the message loop.
- Log line: `reader <short>: <status> seen=… stored=… pending=… skipped=… skipped_errors=… units=<n> waited=<s>s`.

## settings.py

- `GmailSettings.quota_units_per_minute` from `GMAIL_QUOTA_UNITS_PER_MINUTE` (default 5000, 100 to 6000).

## cli.py

- The default Gmail factory builds `GmailClient(token, pacer=Pacer(settings.quota_units_per_minute, deadline))`, with a new pacer for each reader.
