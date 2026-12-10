# Quickstart: Native sign-in

## Automated (cloud thread)

```bash
pnpm --filter client test && pnpm --filter desktop test && pnpm --filter @news-reader/ui test
PW_CHROMIUM_PATH=/opt/pw-browsers/chromium pnpm native:desktop:smoke   # app link on cold start + second instance
pnpm native:android:build && node apps/client/native-tests/android-smoke.mjs   # needs an emulator (CI)
```

Expected: the desktop smoke opens `io.chrishacker.newsreader://sign-in?error_code=otp_expired…` and sees the "no longer valid" notice in the existing window; the Android smoke does the same with `adb shell am start -a android.intent.action.VIEW -d …`; the iOS job (label `ios`) uses `xcrun simctl openurl`.

## Manual end-to-end against dev (needs a person)

Prerequisite: Deploy dev has applied the allow-list (check `additional_redirect_urls` contains `io.chrishacker.newsreader://sign-in`).

1. **Android emulator**: build with dev settings (`VITE_SUPABASE_URL`/`VITE_SUPABASE_PUBLISHABLE_KEY` of dev) and install. Email link: request a link, open Gmail in the emulator's Chrome, tap the link → Chrome asks to open News reader → feed. Google: tap Continue with Google → Custom Tab → choose account (a person types the password) → back in the app, feed, Settings shows Gmail connected.
2. **iOS simulator (Mac)**: same as Android; Safari shows "Open in News reader?".
3. **Desktop**: development runs on macOS/Linux cannot receive app links (Electron registers handlers only for packaged apps there); test by pasting the link with `electron . "io.chrishacker.newsreader://sign-in?code=…"` or wait for device builds. On Windows, `pnpm --filter desktop start` registers the dev handler.

## For device builds

- Desktop packages must declare the scheme: `CFBundleURLTypes` in the Mac app's Info.plist and `MimeType=x-scheme-handler/io.chrishacker.newsreader;` in the Linux .desktop file; Windows registers at first start.
- No Apple or Google console changes are needed for the custom scheme.
