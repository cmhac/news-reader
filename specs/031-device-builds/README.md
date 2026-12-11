# Device builds: installable apps without an app store

## In short

Makes GitHub build installable copies of the app that Chris can put on his own devices: a Mac disk image, a Windows installer, an Android app file, and an iPhone build prepared on his Mac.

## What problem this solves

The apps from 027 could only run from a developer setup. Chris wanted to install them on his devices without app stores or paid developer certificates.

## What changes

A new workflow runs when a release tag is pushed, or by hand. It builds the app once and packages it for Mac, Windows and Android, checks each package installs and starts, and publishes them as a GitHub release. Tags marked "dev" point at the development setup, and plain version tags are full releases. Android builds are signed with a stable key, so later versions install as updates. A guide covers the one-time warnings Mac and Windows show for unsigned apps, and a command prepares the iPhone build on Chris's Mac.

## Where it fits

Packages the apps from 027 and 028, extending the release flow from 004. Its Android build shares the download cache from 032.

## Status

Shipped Dec 10, 2026.

## Links

- [Full specification](spec.md)
- [Plan](plan.md)
- [Tasks](tasks.md)
- [Research notes](research.md)
- [How to check it works](quickstart.md)
- Related: [027-native-shells](../027-native-shells/)
- Related: [028-native-sign-in](../028-native-sign-in/)
- Related: [004-environments-and-release](../004-environments-and-release/)
- Related: [032-gradle-ci-cache](../032-gradle-ci-cache/)
