# Quickstart: Gmail request pacing

## Automated (no Google, no real sleeping)

`uv run pytest -q services/gmail/newsletters` from the repo root. Scenarios:

- Pacer: under budget, no wait; over budget, waits only until the oldest spending ages out; never more than the budget in any rolling 60 s; a wait past the deadline raises `PacingDeadline`.
- Client: each page of a list is charged 5 and each full fetch 60; a 403 `userRateLimitExceeded` waits 60 s (or Retry-After if longer) once and repeats; a second refusal raises; `dailyLimitExceeded` is not repeated.
- Backlog of 300 with a fake Gmail that refuses above 6,000 units a minute: no refusal, 150 handled, position saved.
- A normal run of 20 emails waits 0 s.
- The log line shows `units=` and `waited=`.

## On dev, after deploy

Watch the `gmail-newsletters-dev` logs. A backlog run should show `seen=150` with no 403, and `waited=` of roughly 50 to 60 s: 150 full fetches cost 9,000 units, against a 5,000-unit budget.
