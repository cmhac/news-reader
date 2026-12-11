#!/usr/bin/env bash
# Spec 027: iOS shell smoke test (macOS with Xcode). Needs the simulator build from
# `pnpm native:ios:build`. Boots the first available iPhone simulator, installs and launches the
# app with its console captured, waits for Capacitor's "WebView loaded" line, takes a screenshot.
set -euo pipefail
APP_ID=io.chrishacker.newsreader
HERE="$(cd "$(dirname "$0")" && pwd)"
APP="$HERE/../ios/App/build/Build/Products/Debug-iphonesimulator/App.app"
OUT="${NATIVE_SHOTS:-$HERE/../native-shots}"
mkdir -p "$OUT"
LOG="$OUT/ios-console.log"

UDID=$(xcrun simctl list devices available | grep -m1 -E '^\s+iPhone' | sed -E 's/.*\(([0-9A-F-]{36})\).*/\1/')
[ -n "$UDID" ] || { echo "No iPhone simulator available"; exit 1; }
echo "Simulator: $UDID"
xcrun simctl boot "$UDID" 2>/dev/null || true
xcrun simctl bootstatus "$UDID" -b
xcrun simctl install "$UDID" "$APP"
# Right after a cold boot the first launch can hang with no output (seen on GitHub's macOS
# runner: app installed, home screen showing, empty console). Passing runs took 18 to 66 s,
# so try up to 2 launches, 75 s each.
ATTEMPT_LIMIT=75
for attempt in 1 2; do
  : >"$LOG"
  xcrun simctl launch --console-pty --terminate-running-process "$UDID" "$APP_ID" >"$LOG" 2>&1 &
  LAUNCH=$!
  for ((i = 0; i < ATTEMPT_LIMIT; i++)); do
    if grep -q "WebView loaded" "$LOG"; then
      sleep 3 # let the landing page paint before the screenshot
      xcrun simctl io "$UDID" screenshot "$OUT/ios-screen.png"
      echo "iOS shell OK in ${i} s (launch attempt ${attempt})"
      # Spec 028: open the sign-in app link in the running app, then screenshot the result.
      xcrun simctl openurl "$UDID" "io.chrishacker.newsreader://sign-in#error_code=otp_expired"
      sleep 4
      xcrun simctl io "$UDID" screenshot "$OUT/ios-app-link.png"
      kill "$LAUNCH" 2>/dev/null || true
      exit 0
    fi
    sleep 1
  done
  echo "Launch attempt ${attempt}: no 'WebView loaded' after ${ATTEMPT_LIMIT} s. Console so far:"
  cat "$LOG"
  kill "$LAUNCH" 2>/dev/null || true
  xcrun simctl terminate "$UDID" "$APP_ID" 2>/dev/null || true
done
LIMIT=$((2 * ATTEMPT_LIMIT))
echo "Timed out after ${LIMIT} s waiting for 'WebView loaded'. Console:"
cat "$LOG"
xcrun simctl io "$UDID" screenshot "$OUT/ios-screen.png" || true
kill "$LAUNCH" 2>/dev/null || true
exit 1
