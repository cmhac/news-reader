# Research: Gmail request pacing

## D1. Where pacing lives

- **Decision**: a `Pacer` object, one per reader, given to `GmailClient`. Every request goes through `GmailClient._get`, which charges the request's cost to the pacer before sending it. That includes each page of a list or history call.
- **Rationale**: `list_messages` and `list_history` make several requests internally. A wrapper around the `MailSource` methods could not see the pages and would undercount.
- **Alternatives**: wrapping `MailSource` (misses pages); a global pacer for the whole run (wrong: the limit is per Gmail user, FR-004).

## D2. Costs

- **Decision**: fixed costs from Google's quota page (checked Dec 10, 2026, <https://developers.google.com/workspace/gmail/api/reference/quota>): profile 1, history 2, list 5, message (format=full) 60, attachment 20. They are kept as constants next to the request kinds that spec 019 added.
- **Rationale**: FR-001. If Google changes the costs, the constants change.

## D3. Rolling window

- **Decision**: the pacer keeps (time, units) for each request in the last 60 seconds, read from a monotonic clock. Before a request it drops entries older than 60 seconds. If used units plus the cost of this request would exceed the budget, it sleeps until the oldest entry ages out, then checks again. The pacer adds up units spent and seconds slept.
- **Rationale**: FR-002 and FR-009. Exact for a rolling window, with no waiting while under budget. Google does not document whether its minute is rolling or fixed, so a rolling window is the safe choice: it never spends more than the budget in any 60 seconds.
- **Alternatives**: a fixed delay between requests (slows the normal run, against FR-009); a token bucket (allows bursts above the budget in a 60-second window).

## D4. Deadline

- **Decision**: the pacer gets the run's deadline (a monotonic time). If a needed wait would end after the deadline, it raises `PacingDeadline` instead of sleeping. `sync_reader` treats `PacingDeadline` in the message loop like running out of time: it marks the reader capped, stops, and saves the position as for a capped run. During the approved-sender backfill, it stops the backfill and saves the position, keeping the previous sync time so the backfill runs again. Anywhere else, the stop is reported as `out_of_time` with progress kept (spec 019 D3) and no error record.
- **Rationale**: FR-005.

## D5. One wait after a rate-limit refusal

- **Decision**: in `GmailClient._get`, the first `GoogleUnavailable` of a reader's run with status 429, or 403 with reason `userRateLimitExceeded` or `rateLimitExceeded`, is logged with Google's detail. The client then sleeps for max(60 s, Retry-After) through the pacer, which applies the same deadline rule, and repeats the request once, charging its cost again. A second such refusal, or any refusal on the repeat, raises as in spec 019. `dailyLimitExceeded`, 5xx and network failures are never repeated.
- **Rationale**: Chris's clarification, Dec 10. One retry per reader per run keeps a run from looping.

## D6. Reporting

- **Decision**: the per-reader log line adds `units=<n> waited=<s>s`. The values come from the client's pacer through two read-only properties, `units_spent` and `seconds_waited`, on `MailClient`. The test fakes report 0.
- **Rationale**: FR-008.

## D7. Setting

- **Decision**: `GMAIL_QUOTA_UNITS_PER_MINUTE`, default 5000, range 100 to 6000. `cli.main` builds the default factory, which creates a `GmailClient` with a new `Pacer` for each reader. The deadline is the run start plus `GMAIL_RUN_DEADLINE_SECONDS`.
- **Rationale**: FR-003. `GMAIL_MAX_MESSAGES_PER_READER` stays at 150 (FR-006).
