# Faster, more reliable Android checks

## In short

Keeps the Android build's downloaded libraries and emulator files between GitHub runs, so the Android check stops downloading everything each time and getting turned away by the download server.

## What problem this solves

The Android check failed because Maven Central, the public library server, refused requests for being too frequent. Every run started from an empty machine and downloaded the same files again.

## What changes

GitHub's cache now keeps the Android build tool's downloads and the emulator's prepared image between runs. A new command keeps the project's total cache under 7 GB, run when a pull request closes and once a day. A test makes sure every Android build job uses the cache. Nothing changes in the app.

## Where it fits

Speeds up the checks from 027 and the builds from 031.

## Status

Shipped Dec 10, 2026.

## Links

- [Full specification](spec.md)
- [Plan](plan.md)
- [Tasks](tasks.md)
- [Research notes](research.md)
- [How to check it works](quickstart.md)
- Related: [027-native-shells](../027-native-shells/)
- Related: [031-device-builds](../031-device-builds/)
