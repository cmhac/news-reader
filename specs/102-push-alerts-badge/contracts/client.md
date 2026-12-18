# Client contract (spec 102)

## AlertsApi (`apps/client/src/alerts/alertsApi.ts`, Supabase and demo versions)

```ts
interface AlertChoices { alertsOn: boolean; frequency: 'arrival' | 'few' | 'daily'; dailyTime: string /* HH:MM */; badgeOn: boolean }
interface AlertsState extends AlertChoices { answered: boolean; lastAlertAt: string | null; lastAlertCount: number | null }
interface AlertsApi {
  state(): Promise<AlertsState>;                 // no row -> defaults, answered false
  save(choices: AlertChoices): Promise<void>;    // set_alerts, with the device's time zone
  answer(choices: AlertChoices): Promise<void>;  // answer_alerts
  registerDevice(d: DeviceRegistration): Promise<void>;
  removeDevice(deviceKey: string): Promise<void>;
}
```

Defaults: alerts off, `arrival`, `08:00`, badge off.

## Device adapter (`apps/client/src/alerts/device/`)

One adapter per shell, chosen by `shellKind()` and platform:

```ts
type DeviceSupport =
  | { kind: 'ok' }                       // can ask
  | { kind: 'blocked' }                  // permission denied by the device
  | { kind: 'home-screen-needed' }       // iPhone/iPad Safari tab
  | { kind: 'unavailable'; reason: 'no-push' | 'not-configured' | 'native-ios' };
interface AlertDevice {
  support(): Promise<DeviceSupport>;
  enable(): Promise<'granted' | 'denied'>;   // asks permission (only from a tap), subscribes, registers
  disable(): Promise<void>;                  // unsubscribes, removes the row
  refresh(): Promise<void>;                  // on app start: re-register if granted, remove if revoked
  badgeSupport(): 'yes' | 'while-open' | 'no';
  setBadge(count: number): Promise<void>;    // 0 clears
}
```

Adapters: `web` (service worker + Push API + Badging API; `home-screen-needed` on iOS when not standalone; `not-configured` when no VAPID public key), `android` (Capacitor push + badge plugins; `not-configured` when the build has no Firebase file), `ios` (badge plugin only; alerts `native-ios`), `desktop` (Notification API, preload `setBadge`; `no` badge off macOS/Unity).

## Hooks and screens

- `useAlerts()` — loads state once per app start, exposes choices, `save`, `answer`, device support, and the device offer state.
- `useAppBadge(unreadNewsletters)` — when `badgeOn`, sets the badge whenever the feed's unread newsletter count changes; clears it when turned off or on sign-out.
- `useDesktopAlerts()` — desktop shell only; polls the alerts row every 2 minutes and shows a notification for a newer `lastAlertAt`.
- `AlertsControls` — the shared switches and frequency radios (mockups 1 to 5); used by the setup step, the sheet and Settings.
- `StepAlerts` — setup step 5, button Finish.
- `AlertsSheet` — one-time sheet (dialog on wide screens) over the feed, shown when setup is finished or skipped and `answered` is false; buttons Not now and Turn on (or Done when alerts are off).
- `DeviceOffer` — feed banner when `alertsOn`, this device is `ok` and not registered, and not dismissed on this device (`localStorage['nr.alerts.offer'] = 'dismissed'`).
- `SettingsNotifications` — after Account; status note by device support (mockups 4, 6, 7).

## Sign-out

Before signing out, the app calls `disable()`'s row removal for this device and clears the badge (FR-017).

## Demo

`?demo=reader` uses an in-memory AlertsApi and a fake device that reports `ok`, so the recordings and UI tests run without a push service.
