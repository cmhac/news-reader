# Cache keys

| Copy | Paths | Primary key | Restore key |
| --- | --- | --- | --- |
| Gradle | `~/.gradle/caches/modules-2`, `~/.gradle/wrapper/dists`, excluding `~/.gradle/caches/modules-2/*.lock` and `gc.properties` | `gradle-<os>-<hash of Android build files>` | `gradle-<os>-` |
| System image | `$ANDROID_HOME/system-images/android-35/google_apis/x86_64` | `sysimg-<os>-35-google_apis-x86_64` | none |
| Virtual device and snapshot | `~/.android/avd/*`, `~/.android/adb*` | `avd-<os>-35-google_apis-x86_64-2048M-<runner image version>` | none |

Android build files hashed: `apps/client/android/**/*.gradle*`, `apps/client/android/**/gradle-wrapper.properties`, `apps/client/android/gradle.properties`, `node_modules/.pnpm/@capacitor+android@*/node_modules/@capacitor/android/capacitor/build.gradle` (the real path; pnpm links it into `apps/client/node_modules`).

A job that runs a Gradle build (`gradlew` or `pnpm native:android:build`) MUST have the Gradle copy step before the build. The emulator copies are only in `run-android`.
