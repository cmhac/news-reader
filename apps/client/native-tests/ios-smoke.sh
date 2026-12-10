#!/usr/bin/env bash
# Spec 027: iOS shell smoke test (macOS with Xcode). Needs the simulator build from
# `pnpm native:ios:build`. Boots the first available iPhone simulator, installs and launches the
# app with its console captured, waits for Capacitor's "WebView loaded" line, takes a screenshot.
set -euo pipefail
APP_ID=io.chrishacker.newsreader
HERE="$(cd "$(dirname "$0")" && pwd)"
APP="$HERE/../ios/App/build/Build/Products/Debug-iphonesimulator/App.app"
OUT="${NATIVE_SHOTS:-$HERE/../native-shots}"
LIMIT=90
mkdir -p "$OUT"
LOG="$OUT/ios-console.log"

UDID=$(xcrun simctl list devices available | grep -m1 -E '^\s+iPhone' | sed -E 's/.*\(([0-9A-F-]{36})\).*/\1/')
[ -n "$UDID" ] || { echo "No iPhone simulator available"; exit 1; }
echo "Simulator: $UDID"
xcrun simctl boot "$UDID" 2>/dev/null || true
xcrun simctl bootstatus "$UDID" -b
xcrun simctl install "$UDID" "$APP"
xcrun simctl launch --console-pty --terminate-running-process "$UDID" "$APP_ID" >"$LOG" 2>&1 &
LAUNCH=$!

for ((i = 0; i < LIMIT; i++)); do
  if grep -q "WebView loaded" "$LOG"; then
    sleep 3 # let the landing page paint before the screenshot
    xcrun simctl io "$UDID" screenshot "$OUT/ios-screen.png"
    echo "iOS shell OK in ${i} s"
    # Spec 028: open the sign-in app link in the running app, then screenshot the sign-in notice.
    xcrun simctl openurl "$UDID" "io.chrishacker.newsreader://sign-in#error_code=otp_expired"
    sleep 4
    xcrun simctl io "$UDID" screenshot "$OUT/ios-app-link.png"
    kill "$LAUNCH" 2>/dev/null || true
    exit 0
  fi
  sleep 1
done
echo "Timed out after ${LIMIT} s waiting for 'WebView loaded'. Console:"
cat "$LOG"
xcrun simctl io "$UDID" screenshot "$OUT/ios-screen.png" || true
kill "$LAUNCH" 2>/dev/null || true
exit 1
