# Research: Cache Android build dependencies in CI

## R1. Which action caches Gradle

- **Decision**: `actions/cache` v6.1.0, already pinned in `ci.yml`, caching `~/.gradle/caches/modules-2` (downloaded libraries and their metadata) and `~/.gradle/wrapper/dists` (the Gradle distribution), excluding Gradle's lock files.
- **Rationale**: it is the only option of the three with a partial-match fallback (`restore-keys`), so a dependency bump still restores most libraries (spec FR-002). It adds no new third-party action. Caching only `modules-2` and the wrapper, not Gradle's transforms or build cache, keeps the copy small for the 7 GB budget (FR-011); everything in those folders is rebuilt locally without network.
- **Alternatives**: `actions/setup-java` `cache: gradle` restores by exact key only (setup-java README), so every changed build file means a full download. `gradle/actions/setup-gradle` defaults to its proprietary "enhanced" cache, a free preview for private repositories; its MIT "basic" provider has no restore keys either (gradle/actions docs, setup-gradle.md).

## R2. Gradle cache key

- **Decision**: `gradle-${{ runner.os }}-<hash>` where the hash covers `apps/client/android/**/*.gradle*`, `apps/client/android/**/gradle-wrapper.properties`, `apps/client/android/gradle.properties` and Capacitor's own `node_modules/.pnpm/@capacitor+android@*/node_modules/@capacitor/android/capacitor/build.gradle` (the real path; pnpm links it into `apps/client/node_modules`) (its dependency list changes with Capacitor upgrades). Restore key `gradle-${{ runner.os }}-`.
- **Rationale**: matches FR-002; `pnpm-lock.yaml` is left out because it changes with every JavaScript dependency bump and would churn the copy.

## R3. When copies are saved

- **Decision**: `actions/cache`'s default: save in the post step only when the primary key missed. On `main` that keeps one current copy visible to every pull request; a pull request that changes the build files saves one copy for its own later pushes (FR-003). GitHub scopes pull request caches to the merge ref (GitHub docs, "Dependency caching reference").

## R4. Emulator caching

- **Decision**: two caches in `run-android`:
  1. System image: path `$ANDROID_HOME/system-images/android-35/google_apis/x86_64`, key `sysimg-<os>-35-google_apis-x86_64`. The SDK path is read from the runner's `ANDROID_HOME` into the step environment first.
  2. Virtual device and snapshot: paths `~/.android/avd/*` and `~/.android/adb*`, key `avd-<os>-35-google_apis-x86_64-2048M-<runner image version>`. On a miss, an extra emulator-runner step creates the device and saves a snapshot (`force-avd-creation: false`, no `-no-snapshot`), as in the android-emulator-runner README. The smoke-test step then boots with `force-avd-creation: false` and `-no-snapshot-save`, so it never overwrites the kept snapshot (FR-010).
- **Rationale**: the README recipe is the action's documented way. The runner image version (`ImageVersion` environment variable on hosted runners) is in the snapshot key because a new image can bring a new emulator build that rejects an old snapshot; the system image does not depend on it.
- **Edge**: if a snapshot cannot be loaded the emulator cold boots, so the check still passes (spec edge case).

## R5. Holding total cache use at 7 GB

- **Decision**: new gate `pnpm gate cache-budget --max-gb 7 [--closed-pr N]`, run by `cache-cleanup.yml` on `pull_request: closed`, daily at 06:17 UTC and by hand. It lists all caches through `GET /repos/{repo}/actions/caches`, deletes every cache of the closed pull request (`refs/pull/N/merge`), then deletes least recently used caches, those of other refs before `main`'s, until the total is at or under 7 × 10^9 bytes. It prints the total before and after and every deletion.
- **Rationale**: GitHub's repository "cache size eviction limit" defaults to 10 GB and its docs do not say it can go lower; changing it is a repository admin setting, not something a thread changes. The workflow's own token with `actions: write` can delete caches (GitHub REST "Delete a GitHub Actions cache for a repository (using a cache ID)").
- **Permissions**: job-level `actions: write`, `contents: read`; workflow default `contents: read`. Checks out the default branch so a closed pull request's code never runs with write permission.
- **Alternatives**: hourly schedule (about 720 billed minutes a month, too costly); a step inside every CI run (would need write permission in CI).

## R6. Device-builds job (spec 031, PR 44)

- **Decision**: the workflow-rules test requires the Gradle cache in every job that runs `gradlew` or `native:android:build`. If PR 44 merges first, this pull request merges `main` in and adds the cache to `device-builds.yml`. Otherwise the 031 thread is sent the exact step to add, and the rule test will fail its pull request until it does.

## R7. Finding from the first CI run (Dec 10)

- android-emulator-runner appends `hw.cpu.ncore` and `disk.dataPartition.size` to the device's `config.ini` on every run where `cores` or `disk-size` is set, even when the device already exists. The smoke step then saw a changed config and cold booted ("The emulator hardware cannot load snapshot ... Reason: different AVD configuration").
- **Fix**: only the snapshot step sets the hardware; the smoke step passes `cores: ''` and `disk-size: ''`. The device key gains `EMU_SNAPSHOT_VERSION` (now 2) so the copy saved by the first run, whose config had the extra lines, is not reused.
- Sizes saved by that run (compressed): Gradle 0.44 GB, system image 1.65 GB, device and snapshot 1.73 GB; 3.82 GB in all, above the 3 GB in SC-004.
