# Contract: native CI checks

What each native job promises. Tests and the CI summary rely on these names.

## Job names and CI summary keys

| Key in CI summary `SCOPES` | Job id | Needed when | Reproduce line printed on failure |
|---|---|---|---|
| `android` | `run-android` | `needs.scopes.outputs.frontend == 'true'` | `pnpm native:android:build` then the emulator steps in `specs/027-native-shells/quickstart.md` |
| `desktop` | `run-desktop` | same | `pnpm native:desktop:smoke` |
| `ios` | `run-ios` | pull request has label `ios` | `pnpm native:ios:build` on a Mac, see quickstart |

## Each job

1. Checks out, sets up with Node 24 (`setup` action input).
2. Builds the client with the public test settings `VITE_SUPABASE_URL=http://127.0.0.1:54321`, `VITE_SUPABASE_PUBLISHABLE_KEY=test-publishable-key`.
3. Android/iOS: `cap sync <platform>`; native debug build (Android `assembleDebug`; iOS `xcodebuild` simulator, `CODE_SIGNING_ALLOWED=NO`).
4. Launches the shell and asserts:
   - Android: the web view DevTools socket exists (debugging on), the page URL starts `https://localhost/`, the `h1` reads "Your outlets and newsletters, newest first.", within 90 s of launch.
   - Desktop: the window title is "News reader", the `h1` reads the same, `window.open` to an outside site creates no window, the URL is `app://news-reader/`.
   - iOS: the simulator log shows Capacitor's "WebView loaded" for the app within 90 s.
5. Saves screenshots (and the iOS log) as an artifact kept 7 days, uploaded even on failure.
6. Every wait has its own limit; the job has `timeout-minutes`.

## Triggers

- `ci.yml` `pull_request` types: `opened`, `synchronize`, `reopened`, `labeled` (adding the `ios` label runs CI again so the iOS job runs and is counted).
- `native-ios-scheduled.yml`: `push` tags `v*`, `schedule: '0 9 * * 1'`, `workflow_dispatch`.
