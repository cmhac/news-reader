---
description: "Tasks for spec 102, push alerts and unread newsletter badge"
---

# Tasks: Push alerts and unread newsletter badge

**Input**: Design documents from `/specs/102-push-alerts-badge/`

**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/](./contracts/), [quickstart.md](./quickstart.md)

**Tests**: Required (constitution VI): each test task comes before the code it covers and must fail first.

**Organization**: By user story, after shared setup and the foundation (contract, database, client API).

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependency on an unfinished task)
- **[Story]**: US1 to US4 from spec.md

## Phase 1: Setup

- [X] T001 Create the uv package `services/alerts` (`pyproject.toml` with `pywebpush==2.5.0`, `google-auth`, `httpx==0.28.1`, worker-core and contracts from the workspace; `src/news_reader_alerts/__init__.py`, `__main__.py`; `tests/`), add it to the workspace `members` in `pyproject.toml`, run `uv lock`, and give it a `README.md`
- [X] T002 [P] Add `@capacitor/push-notifications@9.0.2` and `@capawesome/capacitor-badge@9.0.0` to `apps/client/package.json` and run `pnpm install` and `cap sync` for Android and iOS (Node 24)
- [X] T003 [P] Add `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`, `FCM_SERVICE_ACCOUNT_JSON` (Render), `VITE_VAPID_PUBLIC_KEY` (Vercel, also `deploy/env/client.env.example`), `GOOGLE_SERVICES_JSON_BASE64` (GitHub Actions) to `deploy/required-env.yaml` and run `pnpm gate deploy-config --write-docs` (names only, research R10)

## Phase 2: Foundational (blocks every story)

- [X] T004 Contract: add schemas `alert-frequency`, `alert-platform`, `reader-alerts`, `alert-device`, `alert-push` in `packages/contracts/schemas/` per data-model.md (every field of `reader_alerts` and `alert_devices`, and the push message), add `alerts` to `service.schema.json`, raise `reader-settings` `onboarding_step` maximum to 5 (data-model.md `reader_settings.onboarding_step`); count sentence and payload keys must match contracts/push-payload.md, including no cap on large counts, raise each `x-version` and `packages/contracts/VERSION` (minor), add fixtures, run `pnpm gate contracts --write` (follow the `contract-change` skill)
- [X] T005 Database test first: write `supabase/tests/database/37_push_alerts.test.sql` covering every item in contracts/database.md "Database tests must cover" (fails before T006)
- [X] T006 Migration `supabase/migrations/<timestamp>_push_alerts.sql`: tables `reader_alerts` and `alert_devices` with the fields and checks in data-model.md: `reader_alerts.owner_id`, `reader_alerts.alerts_on`, `reader_alerts.frequency`, `reader_alerts.daily_time`, `reader_alerts.badge_on`, `reader_alerts.time_zone`, `reader_alerts.answered_at`, `reader_alerts.last_alert_at`, `reader_alerts.last_alert_count`, `reader_alerts.updated_at`; `alert_devices.id`, `alert_devices.owner_id`, `alert_devices.device_key`, `alert_devices.platform`, `alert_devices.endpoint`, `alert_devices.p256dh`, `alert_devices.auth`, `alert_devices.created_at`, `alert_devices.last_seen_at`, `alert_devices.failed_at`, and the uniqueness rules, RLS and grants, functions `set_alerts`, `answer_alerts`, `register_alert_device`, `remove_alert_device`, `alert_unread_count`, `alerts_due`, `alert_targets`, `record_alert`, `mark_alert_device_failed`, `service_name` domain adds `alerts`, `onboarding_step` 1 to 5 and `set_onboarding` step 5 (follow the `db-migration` skill); `supabase test db` passes
- [X] T007 [P] Test first, then build `apps/client/src/alerts/alertsApi.ts` (Supabase AlertsApi per contracts/client.md, defaults when no row, time zone from `Intl`) with `alertsApi.test.ts`
- [X] T008 [P] Test first, then add an in-memory AlertsApi to `apps/client/src/data/demoApi.ts` (demo query flags `alerts=ask|offer|blocked|home-screen`) with tests in `demoApi.test.ts`, and wire AlertsApi into the app context (`apps/client/src/shell/AppContext.tsx`, `apps/client/src/data/backend.ts`)
- [X] T009 Test first, then build the device adapter interface and selection in `apps/client/src/alerts/device/index.ts` with a fake adapter for tests and the demo (`device/fake.ts`), per contracts/client.md
- [X] T010 Test first, then build `useAlerts` in `apps/client/src/alerts/useAlerts.ts` (state once per app start, save, answer, device support, `refresh()` on start)

**Checkpoint**: contract, database and client API in place; stories can start.

## Phase 3: User Story 1 - Get an alert when unread newsletters are waiting (P1) MVP

**Goal**: A reader with alerts on gets "You have N unread newsletters" on each set-up device, only when due; tapping opens the feed.

**Independent test**: Database `alerts_due` fixtures plus worker tests with fake senders show one alert with the right count and none when nothing is new; in a browser, a registered device shows the notification and the click opens `/feed`.

- [X] T011 [P] [US1] Tests first in `services/alerts/tests/test_message.py`: count sentence singular and plural, payload has exactly `count`, `badge`, `url` and validates against the `alert-push` schema (contracts/push-payload.md)
- [X] T012 [P] [US1] Tests first in `services/alerts/tests/test_runner.py` with fake store and senders: due readers get one send per working device, `record_alert` after a send, desktop-only reader recorded without a send, 404/410 and FCM `UNREGISTERED` mark the device failed, 429/5xx/network errors are logged and not marked, run record and error log through worker-core, secrets never in logs
- [X] T013 [P] [US1] Tests first in `services/alerts/tests/test_webpush.py` and `test_fcm.py`: request shape (TTL 6 h, urgency, VAPID claims; FCM v1 message fields, tag `nr-unread`, `notification_count` only with badge) using recorded responses, no network
- [X] T014 [US1] Build `services/alerts/src/news_reader_alerts/settings.py`, `message.py`, `store.py` (PostgREST calls to `alerts_due`, `alert_targets`, `record_alert`, `mark_alert_device_failed`), `webpush.py`, `fcm.py`, `runner.py`, `cli.py` (`python -m news_reader_alerts run`); FCM and Web Push each off with a logged notice when their keys are missing
- [X] T015 [US1] Add `alerts-dev` and `alerts-prod` cron services (`*/10 * * * *`, starter, uv sync of `news-reader-alerts`) to `render.yaml`; check with `pnpm gate deploy-config`
- [X] T016 [P] [US1] Tests first in `apps/client/src/pwa/swCore.test.ts`, then add `push` (always show notification, title `News reader`, tag `nr-unread`, badge when `badge` is true) and `notificationclick` (focus or open `/feed`) handlers to `apps/client/src/pwa/swCore.ts`; malformed payloads still show a generic count-free notice (never silent)
- [X] T017 [P] [US1] Tests first, then the web adapter `apps/client/src/alerts/device/web.ts`: support (`home-screen-needed` on iOS when not standalone, `not-configured` with no `VITE_VAPID_PUBLIC_KEY`, `blocked`), `enable` (permission from a tap, `pushManager.subscribe`, `registerDevice`), `disable`, `refresh`
- [X] T018 [P] [US1] Tests first, then the Android adapter `apps/client/src/alerts/device/android.ts` (Capacitor push: permission, `register`, token to `registerDevice`, `pushNotificationActionPerformed` routes to `/feed`, `not-configured` when registration reports no Firebase setup)
- [X] T019 [P] [US1] Tests first, then the desktop adapter `apps/client/src/alerts/device/desktop.ts` and `useDesktopAlerts` in `apps/client/src/alerts/useDesktopAlerts.ts` (poll own row every 2 minutes, notify for a newer `lastAlertAt` than the last shown, click focuses the feed) per research R8
- [X] T020 [P] [US1] Tests first, then the iPhone native adapter `apps/client/src/alerts/device/ios.ts` (alerts `native-ios`, badge only)
- [X] T021 [US1] Write `google-services.json` from `GOOGLE_SERVICES_JSON_BASE64` only when the secret is set in `.github/workflows/device-builds.yml` and `.github/workflows/native-android-release.yml`; add `apps/client/android/app/google-services.json` to `.gitignore`; confirm the Android build still passes without it
- [X] T022 [US1] Sign-out removes this device's row and clears the badge before signing out (`apps/client/src/auth/` sign-out path), with a test

## Phase 4: User Story 2 - Choose once, the first time (P1)

**Goal**: New readers answer as setup step 5; readers who finished or skipped setup get a one-time sheet; a new device gets a one-tap offer when alerts are on.

**Independent test**: `/setup?demo=onboarding` step 5 and `/feed?demo=reader&alerts=ask` save an answer once and never show again; `&alerts=offer` shows the banner, Close hides it on this device.

- [X] T023 [P] [US2] Tests first, then `apps/client/src/pages/alerts/AlertsControls.tsx` (alerts switch, frequency radios shown only when on with `arrival` preselected, daily time picker defaulting to 08:00, badge switch; app classes `nr-switch`, `nr-radio-row`, `nr-button`; matches mockups 1, 2, 5)
- [X] T024 [US2] Tests first, then `apps/client/src/pages/setup/StepAlerts.tsx` and setup step 5 in `apps/client/src/pages/Setup.tsx`, `SetupFrame.tsx` and `progressText.ts` (five dots, button Finish; Finish calls `answer` then finishes setup; Skip does not answer); update `settingsApi.ts` `OnboardingStep` to 1 to 5
- [X] T025 [US2] Tests first, then `apps/client/src/pages/alerts/AlertsSheet.tsx` and its gate on the feed (`apps/client/src/pages/Feed.tsx` or a shell gate): shown once per app start when setup is finished or skipped and not answered; bottom sheet on phones, centred dialog on wide screens; Not now, Done and Turn on all call `answer`; focus trapped, Escape closes as Not now
- [X] T026 [US2] Tests first, then `apps/client/src/pages/alerts/DeviceOffer.tsx` on the feed (replaces nothing; sits with the existing banners) per contracts/client.md: shown when alerts are on, device `ok`, not registered, not dismissed; Turn on calls `enable`; Close stores `nr.alerts.offer`
- [X] T027 [US2] Permission denied from any ask shows the blocked note and still records the answer (spec US2 scenario 4), with a test
- [X] T028 [P] [US2] Playwright tests `apps/client/tests/ui/alerts-ask.spec.ts` (setup step 5, sheet once, Not now remembered across reload in demo, offer banner) with axe, phone and desktop

## Phase 5: User Story 3 - Change alerts and badge in Settings (P2)

**Goal**: A Notifications section after Account with the same controls and a plain status note.

**Independent test**: `/settings?demo=reader` changes save; `&alerts=blocked` and `&alerts=home-screen` show the notes from mockups 6 and 7 and no switch that cannot work.

- [X] T029 [US3] Tests first, then `apps/client/src/pages/settings/SettingsNotifications.tsx` in `apps/client/src/pages/Settings.tsx` after Account: `AlertsControls`, status note by device support (on, blocked with how to allow, home-screen needed, not available), "Off" in place of a switch that cannot work, changes saved through `save`, turning alerts on asks permission from the tap
- [X] T030 [P] [US3] Playwright tests `apps/client/tests/ui/alerts-settings.spec.ts` (each status, saving, layout in light, dark, e-ink) with axe

## Phase 6: User Story 4 - Unread count on the app icon (P2)

**Goal**: The icon shows the unread newsletter count where supported, updates while open, clears at zero and when turned off.

**Independent test**: With the fake adapter, reading a newsletter lowers the badge within one update; turning the badge off clears it.

- [X] T031 [US4] Tests first, then `useAppBadge` in `apps/client/src/alerts/useAppBadge.ts`, fed from the feed's unread newsletter count (`apps/client/src/feed/useFeed.ts` counts), clearing at 0, when off and on sign-out
- [X] T032 [P] [US4] Tests first, then `setBadge` in each adapter: Badging API (web, installed only), `@capawesome/capacitor-badge` (Android, iOS), desktop preload
- [X] T033 [US4] Tests first, then a sandboxed preload in `apps/desktop/src/preload.ts` exposing only `setBadge(n)` through `contextBridge`, an `ipcMain` handler in `apps/desktop/src/shell.ts` calling `app.setBadgeCount` (macOS and Linux Unity; elsewhere `badgeSupport()` is `no`), packaging in `apps/desktop/electron-builder.yml`; desktop smoke still passes
- [X] T034 [US4] Settings badge note when the device cannot show a number or only updates while open (FR-020), with tests in `SettingsNotifications` tests

## Phase 7: Polish and cross-cutting

- [X] T035 [P] CLAUDE.md Commands line for spec 102 (alerts worker, adapters, Chris's setup steps pointer to quickstart), and note in `specs/062-new-user-onboarding/README.md` status that setup now has a fifth step (spec 102)
- [X] T036 [P] `services/alerts/README.md` and `docs/setup/manual-setup.md` (VAPID, Firebase, Render sync), names only
- [X] T037 Run the visual-qa skill on every changed screen (light, dark, e-ink, phone and desktop), fix findings with Playwright regression tests, write `specs/102-push-alerts-badge/visual-qa/report.json`
- [X] T038 Record with `pnpm record:ui` (new demo routes), publish the artifact, comment the link on PR 190, `pnpm record:link`
- [X] T039 Run `/speckit-converge` and finish every convergence task; tick tasks; README status; memory note
- [ ] T040 Dev checks after merge and Chris's setup (quickstart section 3) — Chris

## Dependencies

- Phase 1 then Phase 2 (T004 before T005 and T006; T006 before T007 to T010 run against the local stack).
- US1 (Phase 3) needs Phase 2. US2 and US3 need Phase 2 and the adapters from US1 (T017 to T020) for real devices; with the fake adapter they can be built alongside US1. US4 needs T009 and the adapters.
- Polish last.

## Parallel examples

- Phase 2: T007, T008 together after T006.
- US1: T011, T012, T013 (worker tests) alongside T016 to T020 (client), different packages.
- US2: T023 then T024, T025, T026 in sequence (shared controls), T028 alongside.

## Implementation strategy

MVP is US1 with the Settings section's switch (US3 T029) so an alert can be turned on; then US2 for the ask, then US4. Build order in this pull request: Phases 1 and 2, US1, US2, US3, US4, polish, one push after converge.

## Phase 8: Convergence

- [X] T041 Reword FR-021 in `specs/102-push-alerts-badge/spec.md` to allow the yes/no badge flag beside the count and feed link once Chris answers the badge-flag question (the worker, contract `alert-push` and service worker already send and read it) per FR-021 (partial)
