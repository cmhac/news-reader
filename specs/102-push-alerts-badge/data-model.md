# Data model: Push alerts and unread newsletter badge

Database details (grants, functions) are in [contracts/database.md](./contracts/database.md). Each table has a JSON Schema in `packages/contracts/schemas`.

## reader_alerts (one row per reader) — schema `reader-alerts`

| Field | Type | Rule |
| --- | --- | --- |
| owner_id | uuid, primary key | references `auth.users`, `on delete cascade` (FR-022) |
| alerts_on | boolean, default false | FR-001 |
| frequency | `alert_frequency`: `arrival`, `few`, `daily`; default `arrival` | FR-003 |
| daily_time | time, default 08:00 | used only by `daily`; whole quarter hours from the picker |
| badge_on | boolean, default false | FR-001 |
| time_zone | text, IANA name, default `UTC` | saved with every change from the device (`Intl` time zone); checked against `pg_timezone_names` |
| answered_at | timestamptz, null | set by any answer to the first-time ask (FR-005); null = not asked or not answered |
| last_alert_at | timestamptz, null | server only |
| last_alert_count | integer >= 1, null | server only; the desktop app reads it (R8) |
| updated_at | timestamptz | touch trigger |

No row means every default: alerts and badge off, not answered.

Transitions: `answered_at` goes from null to a time once and never back. `alerts_on` and `badge_on` change freely through `set_alerts`. `last_alert_*` change only through `record_alert` (service role).

## alert_devices (many per reader) — schema `alert-device`

| Field | Type | Rule |
| --- | --- | --- |
| id | uuid, primary key | |
| owner_id | uuid | references `auth.users`, `on delete cascade` |
| device_key | text, 16 to 64 characters | random id the app keeps in local storage; unique per owner |
| platform | `alert_platform`: `web`, `android`, `desktop` | |
| endpoint | text, null | Web Push endpoint URL or FCM token; null for `desktop` |
| p256dh, auth | text, null | Web Push keys; required when platform is `web`, null otherwise |
| created_at, last_seen_at | timestamptz | `last_seen_at` refreshed on each app start |
| failed_at | timestamptz, null | set by the worker on a dead address (R4); cleared when the app registers again |

Uniqueness: `(owner_id, device_key)`, and `endpoint` unique across all readers: registering an endpoint another account held moves it to the caller (a shared computer after a different sign-in), so one device never alerts two accounts.

Lifecycle: registered when the reader turns alerts on (or takes the device offer) and permission is granted; refreshed on app start while permission holds; deleted when the reader turns alerts off on that device, signs out, or the app finds permission revoked; marked failed by the worker.

## reader_settings (changed)

`onboarding_step` allows 1 to 5 (5 = alerts). Schema `reader-settings` maximum 5.

## service_name (changed)

Adds `alerts`, for the worker's run records and error log. Schema `service` enum adds `alerts`.

## Push message — schema `alert-push`

`{ "count": integer >= 1, "badge": boolean, "url": "/feed" }`. Nothing else. See [contracts/push-payload.md](./contracts/push-payload.md).
