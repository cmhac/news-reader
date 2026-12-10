# Quickstart: native shells

Run from the repository root. Cloud threads: `export PATH=/opt/node24/bin:$PATH` for any `cap` step, and `export ANDROID_HOME=/opt/android-sdk` after installing the SDK command-line tools there (see "Android SDK in a cloud thread").

## 1. Build and sync

```sh
pnpm native:android:build   # web build (test settings) + cap sync android + ./gradlew assembleDebug
pnpm native:ios:build       # Mac only: web build + cap sync ios + xcodebuild for the simulator, unsigned
```

Expected: `apps/client/android/app/build/outputs/apk/debug/app-debug.apk`; on a Mac, `App.app` under `apps/client/ios/build`.

## 2. Desktop shell

```sh
pnpm --filter client build          # or with real VITE_ values for a real sign-in later
pnpm --filter desktop start         # opens the window (needs a display)
pnpm native:desktop:smoke           # headless smoke test (xvfb-run on Linux)
```

Expected: window titled "News reader" on the landing page; smoke test passes and writes `apps/desktop/test-results/desktop-landing.png`.

## 3. Android on an emulator (CI, or a machine with KVM)

```sh
adb install -r apps/client/android/app/build/outputs/apk/debug/app-debug.apk
node apps/client/native-tests/android-smoke.mjs   # launches, checks the h1 over CDP, saves screenshots
```

## 4. iOS on a simulator (Mac)

```sh
bash apps/client/native-tests/ios-smoke.sh   # boots an iPhone simulator, installs, launches, waits for "WebView loaded", screenshot
```

## 5. CI

- Any client or desktop change: "Android shell" and "Desktop shell" jobs run; CI summary lists `android` and `desktop`.
- Add the `ios` label to a pull request to run "iOS shell"; it also runs on `v*` tags, Mondays 09:00 UTC on main, and by hand (Actions, "Native iOS", Run workflow).

## Android SDK in a cloud thread

Download `commandlinetools-linux-*_latest.zip` from dl.google.com into `/opt/android-sdk/cmdline-tools/latest`, accept licences with `sdkmanager --licenses`, install `platform-tools` and `platforms;android-37`. If Gradle gets HTTP 429 from Maven Central, add a user-level init script in `~/.gradle/init.d/` that adds `https://maven-central.storage-download.googleapis.com/maven2/` (never commit it). No emulator: cloud threads have no KVM.

## What later specs need from Chris

- Article web view: nothing.
- Native sign-in: Google Cloud iOS and Android OAuth clients (console clicks), Supabase redirect URL for the app's deep link.
- Device builds: his Mac with Xcode and a free Apple ID to install on his iPhone (reinstall about weekly), USB debugging or an APK download for Android, accepting unsigned-app warnings on Mac and Windows.
