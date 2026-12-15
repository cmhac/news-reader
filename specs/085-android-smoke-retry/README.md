# Android check on releases only, with a cap and one retry

## In short

The Android emulator check no longer runs on pull requests. It runs when a release is tagged (and by hand), gives its emulator test 5 minutes per attempt, and tries a second time before it reports a failure.

## What problem this solves

Every pull request runs a short test inside an Android emulator (a virtual phone). Now and then the emulator hangs while starting up. The check then waited 12 minutes, failed, and turned the whole pull request red even though nothing was wrong with the change. Fixing it meant someone clicking "re-run" by hand. Normal runs finish in about 4 minutes, so 12 minutes of waiting was mostly waste.

## What changes

The Android check moves out of the pull request checks, the same way the iOS check did earlier, so it runs only on release tags and when started by hand. Each attempt at the emulator test is cut off after 5 minutes. If an attempt fails or is cut off, the leftover emulator is stopped and the test runs one more time. The check goes red only if both attempts fail. A passing run looks exactly the same as before. A real bug in the app would still fail, after one extra attempt of up to 5 minutes. Android problems are now found at release time instead of on the pull request. The first release run after this change starts without the saved Gradle and emulator caches, because GitHub shares caches only with the same branch or tag and the main branch; starting the check by hand once on main warms them. Nothing in the app itself changes.

## Where it fits

This moves the "Android shell" job out of `.github/workflows/ci.yml` into a workflow that release tags call, next to the iOS one (`../031-device-builds/`), and changes the summary check and the test that guards that workflow's shape (`tooling/tests/workflow-rules.test.ts`). It builds on the emulator snapshot caching from `../032-gradle-ci-cache/` and the native shell checks from `../027-native-shells/`.

## Status

Implemented, waiting for CI and review

## Links

- [Full specification](spec.md)
- [Plan](plan.md)
- [Gradle and emulator caching](../032-gradle-ci-cache/)
- [Native shells](../027-native-shells/)
