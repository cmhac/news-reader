# Quickstart: Gmail worker error handling

## Automated

```sh
cd services/gmail/newsletters
uv run pytest -q
pnpm gate coverage && pnpm gate diff-coverage
```

The scenarios covered:
- 403 `insufficientPermissions` on one message: the message is skipped, the rest are stored, and the log has the detail and `reprocess_position`.
- 403 `userRateLimitExceeded` on message 4 of 6: the reader stops, messages 1 to 3 are handled, position is `w:<ms of 3>`, nothing skipped.
- 401: the reader stops, recorded as an error, progress kept.
- 21 refusals: the reader stops after the skip limit.
- Non-JSON error body: an excerpt is kept, truncated.
- The Dec 9 regression: a stop part-way reports real counts.

## On dev after merge

1. Wait for the next `gmail-newsletters-dev` run (every 10 minutes) or start one from Render.
2. In the Render logs, look for `reader 50478908:` and any `skipped message` or `stopped:` lines. Google's reason now shows.
3. `select message from pipeline_errors where service='gmail' order by last_seen_at desc limit 5;` shows the same detail.

## Reprocessing a skipped message by hand (dev only)

1. Copy `reprocess_position=w:<ms>` from the skip log line.
2. `update gmail_accounts set history_id = 'w:<ms>' where owner_id = '<reader id>';` (run it on dev, by hand, with Chris's go-ahead).
3. The next run lists mail from that time again. Items already stored are not duplicated.
