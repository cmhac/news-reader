# Research: Push alerts and unread newsletter badge

All facts checked on Dec 18, 2026. Sources are listed under each decision.

## R1. How alerts reach each platform

- **Decision**: Web Push with VAPID for every browser and installed web app (including iPhone and iPad Home Screen web apps); Firebase Cloud Messaging HTTP v1 for the Android app; the desktop app shows alerts itself while running; the iPhone native app gets no remote alerts yet.
- **Rationale**: Web Push is the only route to iPhone without the paid Apple Developer Program (the project uses a free Personal Team until phase 4, spec 031). On iPhone it works only for web apps added to the Home Screen, iOS 16.4 or later. Capacitor's Android app has no service worker, so it needs FCM through `@capacitor/push-notifications` 9.0.2 (peer `@capacitor/core` >= 9). Electron does not implement the Push API, so the desktop app polls while running.
- **Alternatives**: OneSignal or another hosted service (rejected: a third party holding reader device data for a two-platform need); APNs for the native iPhone app (blocked on the paid account).
- **Sources**: [WebKit: Web Push for Web Apps on iOS and iPadOS](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/); npm `@capacitor/push-notifications` 9.0.2 (`npm view`, Dec 18); spec 031 memory note on the Personal Team.

## R2. Where the sending runs

- **Decision**: A new Python cron worker `alerts` on Render every 10 minutes (`alerts-dev`, `alerts-prod`), in its own package `services/alerts`, using worker-core for settings, PostgREST storage, run records and the error log.
- **Rationale**: Matches the existing workers (spec 016, 018) and the spec's assumption that alerts are checked on the ingest schedule. Keeping it apart from the Gmail worker means a push-service problem never stops newsletter ingest, and the Gmail cron's build stays the same. Cost: Render bills cron jobs per second with a $1 monthly minimum per cron service; a run of a few seconds every 10 minutes stays near the minimum.
- **Alternatives**: Run the pass at the end of the Gmail worker (rejected: couples two failure domains and one build); a Supabase Edge Function on pg_cron (rejected: no Deno runtime or edge functions in this project yet, and Web Push encryption libraries are less settled there).
- **Sources**: [Render pricing](https://render.com/pricing), [Render cron jobs](https://render.com/docs/cronjobs).

## R3. Who is due, and the count

- **Decision**: One security-definer SQL function `alerts_due(p_now)`, executable by the service role only, returns each reader who has alerts on, at least one working device, an unread newsletter count of at least 1, a newsletter that arrived (`items.created_at`) after the last alert, and an open frequency window. The count comes from `alert_unread_count(p_owner)`, the same rule as `feed_unread_counts()` after spec 103 (each sender's two newest not-hidden newsletters, unread in the app), and a database test proves the two agree for the same reader.
- **Frequency windows** (reader's saved time zone):
  - As they arrive: due when no alert was sent in the last 60 minutes.
  - A few times a day (9:00, 13:00, 18:00) and once a day (saved time, default 08:00): due when the latest slot at or before now is later than the last alert and less than 20 minutes old (two worker runs), so one missed run still sends and a newsletter that arrives later waits for the next slot.
- **Rationale**: Doing the selection in SQL keeps the unread rule in one language next to the feed's, and one query serves every reader.
- **Alternatives**: Computing counts in Python from raw rows (rejected: a second copy of the pinned rule to drift).

## R4. Dead devices

- **Decision**: A Web Push response of 404 or 410, or an FCM `UNREGISTERED` (404) or `INVALID_ARGUMENT` about the token, marks the device failed (`failed_at`) and the worker stops sending to it. The app re-registers on each start when permission is granted, which clears `failed_at` or replaces the row. Other errors (429, 5xx, network) are logged and retried on the next run.
- **Rationale**: RFC 8030 says the application server should drop a subscription on 410; Safari may delay reporting, so the client's re-registration on each visit also prunes stale rows (FR-017).
- **Sources**: [FCM error codes](https://firebase.google.com/docs/cloud-messaging/error-codes); [RFC 8030](https://www.rfc-editor.org/rfc/rfc8030); [Pushpad on 410](https://pushpad.xyz/blog/web-push-error-410-the-push-subscription-has-expired-or-the-user-has-unsubscribed).

## R5. Libraries for sending

- **Decision**: `pywebpush` 2.5.0 (aes128gcm encryption and VAPID signing; depends on `cryptography`, `http-ece`, `py-vapid`, `requests`), called in a thread from the async worker; `google-auth` 2.x to mint the FCM OAuth token from a service account, then a plain `httpx` POST to `https://fcm.googleapis.com/v1/projects/<id>/messages:send`.
- **Rationale**: Hand-written Web Push encryption is error-prone; `firebase-admin` pulls in far more than one HTTP call needs.
- **Sources**: PyPI metadata for pywebpush 2.5.0, py-vapid 1.9.6, google-auth 2.63.7 (Dec 18); [FCM HTTP v1 send](https://firebase.google.com/docs/reference/fcm/rest/v1/projects.messages/send).

## R6. What a push carries

- **Decision**: `{"count": N, "badge": true|false, "url": "/feed"}` (contract `alert-push`). The title and sentence are built on the device (service worker, Android notification fields built by the worker from the count only). The `badge` flag tells the service worker whether to call `setAppBadge(N)`.
- **Note for Chris**: FR-021 says only the count and a link may be sent; the yes/no badge flag is not reader content, but it is one more field, so FR-021's wording needs a small update when this plan is approved.
- **Rationale**: The service worker cannot read the reader's settings (spec 053 keeps reader data out of it). Every push shows a notification, so Safari never revokes the subscription.
- **Sources**: [WebKit blog (no silent pushes)](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/).

## R7. The badge

- **Decision**: Installed web apps: `navigator.setAppBadge` / `clearAppBadge` from the page while open and from the service worker on push. Android and iPhone native apps: `@capawesome/capacitor-badge` 9.0.0 while open (Android launchers also count notifications themselves). Desktop: `app.setBadgeCount` through a sandboxed preload that exposes one `setBadge(n)` call; documented for macOS (dock) and Linux Unity only, so Settings says "not available" on Windows and other Linux desktops. Browser tabs and Chrome on Android: no badge; Settings says so (FR-020).
- **Sources**: [MDN Badging API](https://developer.mozilla.org/en-US/docs/Web/API/Badging_API); [Electron app.setBadgeCount](https://www.electronjs.org/docs/latest/api/app); npm `@capawesome/capacitor-badge` 9.0.0.

## R8. Desktop alerts while running

- **Decision**: The worker treats an account that has a `desktop` device like any other due reader and records the alert (`last_alert_at`, `last_alert_count`) even when no push device exists. The desktop app polls its own `reader_alerts` row every 2 minutes (the feed's existing poll interval) and shows a system notification through the web Notification API when `last_alert_at` is newer than the last one it showed. Clicking it focuses the window at the feed.
- **Rationale**: One rule decides every alert; the desktop app only mirrors it.

## R9. Asking, and remembering the answer

- **Decision**: `reader_alerts.answered_at` records any answer (turn on, Not now, close). Setup gains a fifth step (`onboarding_step` 1 to 5) for readers in setup; an `AlertsAsk` gate on the feed shows the one-time sheet for readers whose setup is finished or skipped and whose `answered_at` is null. Skipping setup leaves `answered_at` null. The per-device offer is remembered in the device's local storage (`nr.alerts.offer`), since it is about this device only.
- **Permission**: requested only from the tap on Turn on (FR-011): `Notification.requestPermission()` then `pushManager.subscribe` on the web, `PushNotifications.requestPermissions()` then `register()` on Android.

## R10. Keys and setup Chris does by hand

- VAPID key pair per environment: private key and subject (`mailto:` contact) in the Render environment groups (`VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`); public key in Vercel (`VITE_VAPID_PUBLIC_KEY`).
- Firebase project with the Android app id: service account JSON in Render (`FCM_SERVICE_ACCOUNT_JSON`), `google-services.json` as a GitHub Actions secret (`GOOGLE_SERVICES_JSON_BASE64`) that the Android builds write into `apps/client/android/app/` only when set. Without it the Android app builds as today and Settings says alerts are not available yet.
- Render blueprint sync for the two new cron jobs.
- All names go into `deploy/required-env.yaml`; values never in the repo.
