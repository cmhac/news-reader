# Data model: Gmail request pacing

No tables, columns or contract types change.

## Pacer (in memory, per reader, per run)

| Field | Meaning |
|---|---|
| budget | quota units allowed in any rolling 60 seconds (`GMAIL_QUOTA_UNITS_PER_MINUTE`, 100 to 6000, default 5000) |
| deadline | monotonic time after which no wait may end (run start + run deadline) |
| window | (time, units) for each request in the last 60 seconds |
| units_spent | total units charged in the run |
| seconds_waited | total seconds slept for pacing or after a refusal |

## Request costs (constants)

| Kind | Units |
|---|---|
| profile | 1 |
| history | 2 |
| list | 5 |
| message (format=full) | 60 |
| attachment | 20 |

## Reader rate-limit retry (in memory, per reader, per run)

`retried`: whether this reader's one wait-and-repeat after a rate-limit refusal has been used.
