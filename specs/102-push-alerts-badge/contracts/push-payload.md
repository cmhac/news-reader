# Push payload contract (spec 102)

Schema: `packages/contracts/schemas/alert-push.schema.json`.

```json
{ "count": 3, "badge": true, "url": "/feed" }
```

- `count`: integer, at least 1. The unread newsletter count (FR-012).
- `badge`: whether the receiving app should set its icon count to `count` (R6).
- `url`: always `/feed` (FR-015).

No sender, subject, address or any newsletter text, ever (FR-021, SC-006). The worker's tests assert the encoded payload has exactly these keys.

## Text on the device

- Title: `News reader`.
- Body: `You have 1 unread newsletter` when count is 1, else `You have N unread newsletters` (no cap; the badge may show the platform's own cap).
- Tag `nr-unread` so a newer alert replaces an older one instead of stacking.

## Per platform

- **Web Push** (browsers, installed web apps): the JSON above, encrypted (aes128gcm) with VAPID; `TTL` 6 hours, `Urgency: normal`. The service worker's `push` handler always shows the notification (never silent), sets or clears the badge when `badge` is true, and its `notificationclick` handler focuses an open window at `/feed` or opens one.
- **FCM** (Android app): HTTP v1 message with `token`, `notification` `{title, body}` built from the count, `android.notification.tag = "nr-unread"`, `android.notification.notification_count = count` when `badge` is true, and `data` `{count, badge, url}` as strings. The app's `pushNotificationActionPerformed` listener routes to `/feed`.
- **Desktop app**: no push. The app reads its own `reader_alerts` row and shows the same title and body with the system Notification API (R8).
