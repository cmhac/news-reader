# Quickstart: Android check on releases only, with a cap and one retry

1. Read the rules test: `pnpm --filter tooling test -- workflow-rules` (the native shell rule now says: Desktop on pull requests, Android and iOS never; Android has a caller on `v*` tags and by hand; the smoke step has a 5-minute cap and one retry).
2. `pnpm gate ci-filters --check` and `pnpm gate lefthook --write` show no drift.
3. On a pull request that changes `apps/client`, the checks list has no "Android shell" and CI summary passes without it.
4. Start "Native Android" by hand (Actions, Native Android, Run workflow). On `main` it also warms the Gradle and emulator caches that tag runs restore. A passing run shows one smoke attempt and a skipped retry; a hung first attempt shows "Stop a hung emulator" and a second attempt.
5. Pushing a `v*` tag starts the Android check next to the device builds and the iOS check.
