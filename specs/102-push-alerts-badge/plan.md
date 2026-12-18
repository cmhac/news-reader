# Implementation Plan: Push alerts and unread newsletter badge

**Branch**: `102-push-alerts-badge` | **Date**: 2026-12-18 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/102-push-alerts-badge/spec.md`

## Summary

Readers can opt in to alerts that say "You have N unread newsletters" and to an unread newsletter count on the app icon. Choices live in a new reader-owned table (`reader_alerts`), written through checked database functions; each device that can receive alerts registers a row in `alert_devices`. A new Render cron worker (`alerts`, every 10 minutes, Python, `services/alerts`) asks the database which readers are due (alerts on, at least one unread newsletter by the feed's own rule, something new since the last alert, frequency window open), sends Web Push (VAPID) to browsers and installed web apps and Firebase Cloud Messaging (HTTP v1) to the Android app, records the alert, and marks devices whose address is gone. The desktop app, which cannot receive Web Push, polls the reader's own alert record while running and shows the same alert with the system notification API. The badge is set by the app while open (Badging API in installed web apps, a Capacitor badge plugin in the native apps, the dock count on the Mac through a small preload) and by the service worker when a web push arrives.

The ask is the new fifth step of setup for readers in setup, and a one-time sheet over the feed for readers who finished or skipped setup without answering. Settings gets a Notifications section after Account. A device that is not set up while the account has alerts on gets a one-tap banner, once per device. Research, decisions and sources: [research.md](./research.md).

## Technical Context

**Language/Version**: TypeScript 5 (React client, Electron shell), Python 3.12 (worker), SQL (Postgres 17 on Supabase)

**Primary Dependencies**: React + Ionic + Capacitor 9 (`@capacitor/push-notifications` 9.0.2, `@capawesome/capacitor-badge` 9.0.0), the existing service worker build (spec 053), Electron (spec 027); worker: `news-reader-worker-core`, `pywebpush` 2.5.0 (Web Push encryption and VAPID), `google-auth` 2.x (FCM access token), `httpx` 0.28.1

**Storage**: Supabase Postgres: new tables `reader_alerts` and `alert_devices` with row-level security; `reader_settings.onboarding_step` widened to 1 to 5; `service_name` domain gains `alerts`

**Testing**: pgTAP database tests (`supabase test db`), pytest with fakes for the worker (no live push services), Vitest for client logic and the service worker rules, Playwright UI suites with Snug and axe, desktop smoke tests

**Target Platform**: Web browsers and installed web apps (iOS/iPadOS 16.4+ Home Screen apps, Chromium, Firefox, Safari on macOS), Android app (Capacitor), Electron desktop app (alerts while running), iPhone native app (badge only while open)

**Project Type**: Monorepo: web/mobile client, desktop shell, Python cron worker, database

**Performance Goals**: An alert within one worker run (10 minutes) of becoming due; a pass for every due reader finishes well inside one run (a few seconds for tens of readers)

**Constraints**: Payload carries only the count, the badge flag and the feed link (FR-021); keys set by hand in Render, Vercel and GitHub, never in the repo (constitution IX); permission asked only on a tap (FR-011); no silent pushes (Safari revokes after 3)

**Scale/Scope**: Tens of readers, a few devices each; three frequency rules; one new worker; two new tables; four new screens or states (setup step, feed sheet, device banner, Settings section)

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Check | Status |
| --- | --- | --- |
| I. Spec-driven | Spec 102 approved by Chris with mockups (Dec 18, 2:29 PM ET); plan, tasks, analyze, implement, converge in PR 190 | Pass |
| II. Chris decides what merges | Draft PR 190; Chris merges; no merge permission given | Pass |
| III. One agent file | No new agent files; CLAUDE.md gets one Commands line for the alerts worker | Pass |
| IV. Phases in sequence | Feature work in the current phase, like specs 053, 062 | Pass |
| V. Contract is the source of truth | New schemas (`reader-alerts`, `alert-device`, `alert-frequency`, `alert-platform`, `alert-push`), `service` enum adds `alerts`, `reader-settings` step maximum 5; types regenerated; `x-version`s and `VERSION` raised (minor); migrations ship with database tests | Pass |
| VI. Tests and coverage | Tests first per task; worker package at the 90% floor from its first commit; 100% changed lines | Pass |
| VII. Visual QA and recordings | Setup step, sheet, banner, Settings section reviewed in light, dark, e-ink; Playwright regression tests; recording published as an artifact | Pass |
| VIII. Content rules | No newsletter content leaves the database in an alert; the count uses the feed's own rule (spec 059, 103) and never news | Pass |
| IX. Secrets | VAPID private key, FCM service account and `google-services.json` set by hand; only names in `deploy/required-env.yaml` and docs | Pass |
| X. CI runs every gate | New worker under the existing `workers` scope; no new CI jobs except the existing ones picking up the package | Pass |

Post-design re-check: still passes. One spec wording change is needed and noted for Chris: FR-021 lists what a push may carry; the design adds a yes/no "set the badge" flag (not reader content) so the service worker knows whether to set the icon count. See research R6.

## Project Structure

### Documentation (this feature)

```text
specs/102-push-alerts-badge/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── database.md       # tables, functions, grants
│   ├── push-payload.md   # what a push carries, per platform
│   └── client.md         # alerts API, device adapters, UI states
├── design/               # approved mockups
└── tasks.md              # /speckit-tasks
```

### Source Code (repository root)

```text
packages/contracts/schemas/          # reader-alerts, alert-device, alert-frequency, alert-platform, alert-push; service; reader-settings
supabase/migrations/2026121819xxxx_push_alerts.sql
supabase/tests/database/38_push_alerts.test.sql
services/alerts/                     # new uv package news-reader-alerts
├── src/news_reader_alerts/
│   ├── __main__.py, cli.py          # `python -m news_reader_alerts run`
│   ├── settings.py                  # VAPID_*, FCM_* names, never values
│   ├── store.py                     # alerts_due / record_alert / mark_device_failed over PostgREST
│   ├── message.py                   # count sentence, payload (contract alert-push)
│   ├── webpush.py, fcm.py           # senders behind one Sender protocol
│   └── runner.py                    # one pass, run record, error log
└── tests/
render.yaml                          # alerts-dev, alerts-prod cron (*/10)
deploy/required-env.yaml             # VAPID_*, FCM_SERVICE_ACCOUNT_JSON, VITE_VAPID_PUBLIC_KEY, GOOGLE_SERVICES_JSON_BASE64
apps/client/src/
├── alerts/                          # api (supabase + demo), device adapters (web, android, ios, desktop), useAlerts, useAppBadge, useDesktopAlerts
├── pages/setup/StepAlerts.tsx       # setup step 5
├── pages/alerts/AlertsSheet.tsx     # one-time sheet over the feed, AlertsControls shared
├── pages/alerts/DeviceOffer.tsx     # one-tap banner
├── pages/settings/SettingsNotifications.tsx
├── pwa/swCore.ts                    # push + notificationclick + badge
└── data/demoApi.ts                  # demo alerts
apps/client/tests/ui/alerts-*.spec.ts
apps/client/android/                 # push plugin wiring; google-services.json written by CI when the secret is set
apps/desktop/src/                    # preload exposing setBadge; main wires it
.github/workflows/device-builds.yml, native-android-release.yml  # write google-services.json from the secret when present
```

**Structure Decision**: Follow the existing layout: one new Python worker package under `services/` like `services/news/bluesky`, client code in a new `apps/client/src/alerts/` folder plus pages next to the existing setup and settings pages, and one migration with one database test.

## Complexity Tracking

No constitution violations. The one new runtime piece (a third cron job, about $1 a month per environment on Render's minimum) is justified in research R2.
