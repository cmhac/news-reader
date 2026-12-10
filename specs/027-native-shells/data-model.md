# Data model: Native shells

No database or contract change. The feature has three configuration records.

## App identity (one place: `apps/client/src/native/capacitorConfig.ts`)

| Field | Value | Used by |
|---|---|---|
| appId | `io.chrishacker.newsreader` | Android `applicationId`, iOS bundle id, desktop `appId` (device builds) |
| appName | `News reader` | Android label, iOS display name, desktop window title |
| webDir | `dist` | Capacitor copy step; desktop web root |
| debugging | `true` unless `NR_RELEASE=1` | `android.webContentsDebuggingEnabled`, `ios.webContentsDebuggingEnabled` |

Rule: the desktop shell reads the name from the same module's exported constants, so a rename happens once.

## Native check (CI)

| Check | Job | Runs when | Time limit (job / wait step) | Output artifact |
|---|---|---|---|---|
| Android | `run-android` in `ci.yml` | frontend scope changed (PR or push to main) | 30 min / 12 min | `native-android` (2 PNGs, 7 days) |
| Desktop | `run-desktop` in `ci.yml` | frontend scope changed | 15 min / 5 min | `native-desktop` (PNG, 7 days) |
| iOS | `run-ios` in `ci.yml` (calls `native-ios.yml`) | PR labelled `ios` | 30 min / 10 min | `native-ios` (PNG + log, 7 days) |
| iOS | `native-ios-scheduled.yml` | `v*` tag, Monday 09:00 UTC on main, by hand | same | same |

State in CI summary: `needed` (scope changed or labelled) and result `success` → passed; `needed` and anything else → failed; not needed and `skipped` → "no change in scope".
