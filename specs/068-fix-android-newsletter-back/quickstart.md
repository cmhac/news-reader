# Quickstart: verify one back swipe

1. `cd apps/client && PW_CHROMIUM_PATH=/opt/pw-browsers/chromium pnpm e2e tests/ui/letter-history.spec.ts --project=desktop --project=phone` passes (before the fix the first test fails with 3 versus 4 steps).
2. `pnpm gate ci-run --scope frontend --base origin/main` is green.
3. Device check (Chris, after merge): in the Android installed app open a newsletter that loads images, wait a second, swipe back once from the screen edge. The feed shows at once.
