# Research: Keep Android article links in the browser sheet

## R1. What keeps a Custom Tab from handing off to an installed app

- **Decision**: Launch every Custom Tab with a live `CustomTabsSession`.
- **Rationale**: Chrome's [Custom Tabs getting started guide](https://developer.chrome.com/docs/android/custom-tabs/guide-get-started) says Custom Tabs support Android App Links by default (a YouTube link opens the YouTube app), and that passing a `CustomTabsSession` to the `CustomTabsIntent` forces the link to open in the Custom Tab even when the native app is installed.
- **Alternatives considered**: Rewriting links (for example through a redirect) would break the publisher URL and still leave in-article links exposed. Opening a WebView instead of a Custom Tab is what spec 033 replaced (no publisher sign-in, Google sign-in blocked).

## R2. Why the current plugin does not reliably pass a live session

Read from `@capacitor/browser` 9.0.2 `android/src/main/java/com/capacitorjs/plugins/browser/`:

- `Browser.getCustomTabsSession()` returns `null` until `onCustomTabsServiceConnected` has run, and then caches `browserSession` for the life of the object, never resetting it on reconnect.
- `BrowserPlugin.handleOnResume()` binds the service and `handleOnPause()` unbinds it. `BrowserPlugin.open()` starts `BrowserControllerActivity` first; starting it pauses `MainActivity` (so the service is unbound) before the controller's `onCreate` launches the tab with the cached session.
- After the first open, `MainActivity` resumes and rebinds, which makes a new client but the old cached session is reused.

So the session Chrome receives can belong to a connection that has been dropped. Chrome tracks sessions per connected client, so a dropped connection's session cannot be relied on.

- **Decision**: Patch the plugin with pnpm `patchedDependencies` (`pnpm patch` / `pnpm patch-commit`, writing `patches/` and the workspace entry). Changes:
  1. Bind once and keep the binding until the activity is destroyed (`handleOnDestroy`), not on every pause; `bindService` is idempotent.
  2. On every `onCustomTabsServiceConnected`, store the new client and drop the cached session so the next open makes a fresh one; on `onServiceDisconnected` and `onBindingDied`, drop both.
  2b. Make a new session for every launch (CI on c6c6c16 showed the first open delivers the session's page-loaded event and a second open with the first open's session does not, so a closed tab's session is not reused).
  3. If `open` runs while bound but not yet connected, hold the launch until the connection arrives, at most 1.5 s, then launch without a session (today's behaviour). If binding failed (no Custom Tabs browser), launch at once.
- **Rationale**: Smallest change that fixes the cause in the code that already opens the tab; the app's JavaScript and the sheet's options (toolbar color, share) stay as they are. pnpm refuses to install if the patch no longer applies, so a plugin upgrade cannot silently drop the fix.
- **Alternatives considered**: A new local Capacitor plugin for Custom Tabs duplicates the plugin (close handling, PiP workaround, events) for one behaviour. Upstream fix: no stable release after 9.0.2 (npm shows only 9.0.3 nightlies on Dec 12); an upstream issue can follow, but this cannot wait on it. `@capacitor/inappbrowser` `openInSystemBrowser` is a different plugin with its own behaviour and would change spec 033's call.

## R3. How CI can prove a live session

- **Decision**: In `android-smoke.mjs`, register a `browserPageLoaded` listener on the Browser plugin, open `https://example.com/` twice with Back in between, and require the event after each open.
- **Rationale**: The plugin only emits `browserPageLoaded` from the session callback's `NAVIGATION_FINISHED`, so the event reaching the app means Chrome accepted the session for that launch. The second open covers the pause/resume path that broke the old code. The CI emulator (API 35 google_apis) already shows `com.android.chrome` handling the tab.
- **Alternatives considered**: Installing a fake publisher app with approved links on the emulator would test the hand-off directly, but needs a second APK build and Android 12+ link approval via adb on every run; the device quickstart covers the real hand-off instead.

## R4. Guard test

- **Decision**: A Vitest test reads the installed plugin's `Browser.java` and `BrowserPlugin.java` (resolved from `@capacitor/browser`) and checks the patched behaviour: no unbind in `handleOnPause`, unbind in `handleOnDestroy`, session reset on connect, pending launch with a timeout.
- **Rationale**: Runs in the normal unit suite on every frontend change and fails on an unpatched install, so the fix has a fast regression test besides the emulator smoke.
