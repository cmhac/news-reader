# Quickstart: Push alerts and unread newsletter badge

How to check the feature works. Details: [data-model.md](./data-model.md), [contracts/](./contracts/).

## 1. Local checks (agent, before push)

1. Database: start the local stack and run `supabase test db`; `38_push_alerts` covers the rules in [contracts/database.md](./contracts/database.md).
2. Worker: `uv run pytest services/alerts` (fakes only, no push service is called). Coverage floor 90%.
3. Client: `pnpm --filter client test` for the alerts API, adapters, hooks and service worker rules.
4. Screens: `pnpm dev:web`, then with the visual-qa skill in light, dark and e-ink, phone and desktop:
   - `/setup?demo=onboarding` walked to step 5 (Stay up to date, Finish).
   - `/feed?demo=reader&alerts=ask` shows the one-time sheet; Not now hides it for good in the demo session.
   - `/feed?demo=reader&alerts=offer` shows the device banner.
   - `/settings?demo=reader` Notifications section; `&alerts=blocked` and `&alerts=home-screen` show the two status notes.
5. `pnpm record:ui` and publish the recording.

## 2. Setup Chris does by hand (after approval, before the dev check)

1. Make a VAPID key pair for dev (for example `npx web-push generate-vapid-keys`, on your own computer). Put the private key and `VAPID_SUBJECT` (a `mailto:` address) in the Render group `news-reader-dev-env`, and the public key as `VITE_VAPID_PUBLIC_KEY` in the Vercel dev project.
2. Firebase: make a project, add the Android app with the app id from `apps/client/capacitor.config.ts`, then:
   - service account key JSON (Project settings, Service accounts) into Render as `FCM_SERVICE_ACCOUNT_JSON`;
   - `google-services.json` as base64 into GitHub Actions secret `GOOGLE_SERVICES_JSON_BASE64`.
3. After merge, sync the Render blueprint so `alerts-dev` appears.

## 3. Dev checks (after merge and deploy)

1. Web: in Chrome on a computer, sign in on dev, turn alerts on (As they arrive). A new newsletter arrives: within 10 minutes one alert "You have N unread newsletters"; clicking it opens the feed. No second alert within the hour.
2. iPhone: add dev to the Home Screen, open it, turn alerts and badge on, allow. Next due alert shows on the lock screen and the icon shows the count; reading a newsletter in the app lowers the icon count.
3. Android: install a device build made with the Firebase secret, turn alerts on, allow; the alert arrives and opens the feed.
4. Desktop (Mac): with the app open, an alert shows as a system notification and the dock shows the count when the badge is on.
5. Not now on a new account: restart and sign in again; the ask does not come back.
6. Zero unread or nothing new: no alert (check the `alerts-dev` run log: due 0).
7. Sign out on one device: alerts stop on that device, continue on others.
