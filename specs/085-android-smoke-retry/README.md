# Android smoke test cap and one retry

## In short

The Android check in CI now gives its emulator test 5 minutes per attempt and tries a second time before it reports a failure.

## What problem this solves

Every pull request runs a short test inside an Android emulator (a virtual phone). Now and then the emulator hangs while starting up. The check then waited 12 minutes, failed, and turned the whole pull request red even though nothing was wrong with the change. Fixing it meant someone clicking "re-run" by hand. Normal runs finish in about 4 minutes, so 12 minutes of waiting was mostly waste.

## What changes

Each attempt at the emulator test is cut off after 5 minutes. If an attempt fails or is cut off, the leftover emulator is stopped and the test runs one more time. The check goes red only if both attempts fail. A passing run looks exactly the same as before. A real bug in the app would still fail, after one extra attempt of up to 5 minutes. Nothing in the app itself changes.

## Where it fits

This is a change to the CI workflow in `.github/workflows/ci.yml` (the "Android shell" job) and the test that guards that workflow's shape (`tooling/tests/workflow-rules.test.ts`). It builds on the emulator snapshot caching from `../032-gradle-ci-cache/` and the native shell checks from `../027-native-shells/`.

## Status

Draft, waiting for approval

## Links

- [Full specification](spec.md)
- [Gradle and emulator caching](../032-gradle-ci-cache/)
- [Native shells](../027-native-shells/)
