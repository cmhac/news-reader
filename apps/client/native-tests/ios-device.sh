#!/usr/bin/env bash
# Spec 031: prepares the iOS app for Chris's iPhone and opens it in Xcode. Builds the web app
# with the dev settings in release mode, syncs the iOS project, then opens Xcode, where Chris
# picks his Personal Team and presses Run (docs/setup/install-on-devices.md).
# With --ci it builds for a generic iOS device with signing off instead of opening Xcode.
set -euo pipefail
cd "$(dirname "$0")/../../.."
ci=false
[ "${1:-}" = "--ci" ] && ci=true

major=$(node -p 'process.versions.node.split(".")[0]')
if [ "$major" -lt 24 ]; then
  echo "Node 24 or newer is needed (you have $(node -v)). Install it: brew install node@24" >&2
  exit 1
fi
if ! command -v xcodebuild >/dev/null; then
  echo "Xcode is not installed. Install it from the Mac App Store, open it once, then retry." >&2
  exit 1
fi

envfile=apps/client/.env.device
# CI (the device-build workflow) passes NR_WEB_PREBUILT=1 with the web build it already made.
prebuilt="${NR_WEB_PREBUILT:-}"
if [ -z "$prebuilt" ] && [ -f "$envfile" ]; then
  set -a
  # shellcheck disable=SC1090
  . "$envfile"
  set +a
fi
if [ -z "$prebuilt" ] && { [ -z "${VITE_SUPABASE_URL:-}" ] || [ -z "${VITE_SUPABASE_PUBLISHABLE_KEY:-}" ]; }; then
  cat >&2 <<MSG
The dev web settings are missing. Create $envfile with these two lines:

  VITE_SUPABASE_URL=https://qsbqhqliqrcvonscupyd.supabase.co
  VITE_SUPABASE_PUBLISHABLE_KEY=<the publishable key>

Copy the publishable key from
https://supabase.com/dashboard/project/qsbqhqliqrcvonscupyd/settings/api-keys
(the file is ignored by git), then run this command again.
MSG
  exit 1
fi

export NR_RELEASE=1
[ -n "$prebuilt" ] || pnpm native:web
pnpm --filter client exec cap sync ios
if $ci; then
  xcodebuild -project apps/client/ios/App/App.xcodeproj -scheme App -configuration Release \
    -destination 'generic/platform=iOS' -derivedDataPath apps/client/ios/App/build \
    CODE_SIGNING_ALLOWED=NO build
else
  pnpm --filter client exec cap open ios
fi
