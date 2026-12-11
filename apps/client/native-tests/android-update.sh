#!/usr/bin/env bash
# Spec 031: installs a device-build APK on the running emulator, launches it, then installs a
# second build of the same commit with a higher version code over it. Fails on any install
# error, so a signing-key mismatch (INSTALL_FAILED_UPDATE_INCOMPATIBLE) fails the run.
# Usage: android-update.sh <first.apk> <update.apk>
set -euo pipefail
first="$1"
update="$2"
app=io.chrishacker.newsreader

install() {
  local out
  out=$(adb install "$@" 2>&1) || true
  echo "$out"
  if ! grep -q '^Success' <<<"$out"; then
    echo "install failed: $*" >&2
    exit 1
  fi
}

adb wait-for-device
adb uninstall "$app" >/dev/null 2>&1 || true
install "$first"
adb shell monkey -p "$app" -c android.intent.category.LAUNCHER 1 >/dev/null
for _ in $(seq 1 30); do
  if adb shell pidof "$app" >/dev/null 2>&1; then break; fi
  sleep 1
done
adb shell pidof "$app" >/dev/null || { echo "the app did not start" >&2; exit 1; }
sleep 5
adb shell pidof "$app" >/dev/null || { echo "the app stopped after starting" >&2; exit 1; }
before=$(adb shell dumpsys package "$app" | grep -m1 versionName | tr -d '\r' | xargs)
echo "installed: $before"
mkdir -p "${NATIVE_SHOTS:-native-shots}"
adb exec-out screencap -p >"${NATIVE_SHOTS:-native-shots}/android-release.png" || true

install -r "$update"
after=$(adb shell dumpsys package "$app" | grep -m1 versionCode | tr -d '\r' | xargs)
echo "updated in place: $after"
