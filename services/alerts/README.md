# news-reader-alerts

The unread newsletter alerts pass. Every 10 minutes it asks the database which readers are due an alert, sends each of them "You have N unread newsletters" on every phone or browser they turned alerts on for, and records the alert so it is not repeated until something new arrives. Spec: `specs/102-push-alerts-badge/`.

## What a pass does

1. Calls `alerts_due(now)`. A reader is due when alerts are on, they have unread newsletters (the same count as the pinned group on the feed: each sender's two newest, not hidden), the count went up since their last alert, and their chosen timing allows it: "As they arrive" at most once an hour, "A few times a day" at 9 AM, 1 PM and 6 PM, "Once a day" at their chosen time, in their own time zone.
2. Reads the reader's working devices with `alert_targets`.
3. Sends to each device: Web Push (VAPID) for browsers and Home Screen web apps, Firebase Cloud Messaging for the Android app. The message carries only the count, the badge choice and `/feed`; never a sender, subject or text.
4. A push service answer of 404 or 410, or Firebase saying the token is gone, marks the device failed (`mark_alert_device_failed`); it gets no more sends until the app registers it again. Rate limits, server errors and network trouble are retried on the next pass.
5. Records the alert (`record_alert`) when at least one device took it, or when the reader has no device with an address (the desktop app notices the record itself while it is running).

The pass is recorded in `worker_runs` and errors go through worker-core's error log.

## Command

```sh
uv run python -m news_reader_alerts run
```

On Render it runs as the cron job `alerts-<env>` every 10 minutes (`render.yaml`).

## Environment (names only)

`SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `POLLER_CONTACT` (worker-core), and:

- `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`: Web Push. Without them Web Push is off and the pass says so.
- `FCM_SERVICE_ACCOUNT_JSON`: the Firebase service account key. Without it Android alerts are off and the pass says so.

Devices on a platform whose sender is off are skipped and keep waiting. Values are set by hand in the Render environment group; the steps are in `specs/102-push-alerts-badge/quickstart.md`.

## Exit codes

- 0: the pass finished (even if some sends will be retried).
- 1: the pass stopped early; the reason is in the run record and the error log.
- 2: missing worker settings or an unknown command.
