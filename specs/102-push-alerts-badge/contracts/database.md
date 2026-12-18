# Database contract (spec 102)

One migration, `supabase/migrations/<timestamp>_push_alerts.sql`, with `supabase/tests/database/38_push_alerts.test.sql`.

## Tables and access

| Table | authenticated | service role |
| --- | --- | --- |
| reader_alerts | select own row; no direct insert/update/delete (use `set_alerts`, `answer_alerts`) | all |
| alert_devices | select own rows; no direct writes (use `register_alert_device`, `remove_alert_device`) | all |

Row-level security on both: `owner_id = (select auth.uid())`. `anon` gets nothing.

## Functions for the app (security invoker unless noted, `search_path = ''`, raise `42501` when not signed in, `22023` on bad input)

- `set_alerts(p_alerts_on boolean, p_frequency text, p_daily_time time, p_badge_on boolean, p_time_zone text) returns void` — upserts the caller's row; checks frequency and time zone. Does not touch `answered_at` or `last_alert_*`.
- `answer_alerts(p_alerts_on boolean, p_frequency text, p_daily_time time, p_badge_on boolean, p_time_zone text) returns void` — same as `set_alerts` and sets `answered_at = now()` if it is null. "Not now" calls it with both switches off.
- `register_alert_device(p_device_key text, p_platform text, p_endpoint text, p_p256dh text, p_auth text) returns void` — security definer (it may need to remove another account's row holding the same endpoint): upserts by `(owner, device_key)`, clears `failed_at`, refreshes `last_seen_at`, deletes any other owner's row with the same endpoint. Checks the platform rules in data-model.md.
- `remove_alert_device(p_device_key text) returns void` — deletes the caller's row for that key.

## Functions for the worker (security definer, execute granted to `service_role` only)

- `alert_unread_count(p_owner uuid) returns integer` — unread newsletters for that reader by the feed's rule (spec 059, 061, 103). The database test checks it equals the newsletter unread sum of `feed_unread_counts()` run as that reader, for several fixtures (hidden letter, third letter from a sender, read letter, news items).
- `alerts_due(p_now timestamptz default now()) returns table (owner_id uuid, unread integer, badge boolean)` — readers that are due by research R3. A reader with only a `desktop` device is due too (the alert is recorded for the desktop app to show).
- `alert_targets(p_owners uuid[]) returns setof alert_devices` — working devices (`failed_at is null`, endpoint not null) of those readers.
- `record_alert(p_owner uuid, p_count integer, p_at timestamptz) returns void` — sets `last_alert_at`, `last_alert_count`.
- `mark_alert_device_failed(p_id uuid, p_at timestamptz) returns void`.

## Changed

- `reader_settings.onboarding_step` check becomes 1 to 5, and `set_onboarding` accepts step 5.
- Domain `service_name` adds `alerts`.

## Database tests must cover

Defaults with no row; RLS (another reader sees nothing, anon nothing, no direct writes); `set_alerts`/`answer_alerts` validation and `answered_at` set once; device registration rules (web keys required, endpoint moves between owners, failed cleared); `alert_unread_count` equals the feed's count; `alerts_due` for each frequency window, nothing-new, zero unread, failed devices only, alerts off, desktop-only reader; worker functions refused to `authenticated`; account delete cascades; `set_onboarding` step 5.
