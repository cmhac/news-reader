# Feature Specification: Cache Android build dependencies in CI

**Feature Branch**: `032-gradle-ci-cache`

**Created**: 2026-12-11

**Status**: Approved by Chris, Dec 10, 2026 (7:15 PM ET, in thread)

**UI impact**: none

<!--
  UI impact: does this feature change what any screen shows?
  none: no. minor: yes, small (no new screen). significant: new screens or a visible redesign;
  mockups (Design artifacts) must be exported to specs/NNN-slug/design/ with a README.md and approved
  by Chris before any UI code is written. `pnpm gate spec-check` enforces this.
-->

**Input**: User description: "Cache Android (Gradle) dependencies in CI. The Android shell CI job (ci.yml run-android, added by spec 027) failed on PR 42 with Maven Central HTTP 429 Too Many Requests while Gradle downloaded kotlin-stdlib, guava and asm. Sonatype's FAQ (https://central.sonatype.org/faq/429-error/) says limits count per org or shared outbound IP, recommends caching so ephemeral CI machines don't download again, and warns against aggressive retries. Add Gradle dependency and wrapper caching to every CI job that runs Gradle (the Android shell job now; the device-builds Android APK job from spec 031 / PR 44 once that workflow is on main), keyed on the Android project's Gradle files, with action SHAs pinned like the rest of the repo. iOS runs stay as they are (tags and manual dispatch only)."

## Background

Every run of the Android shell check starts on a fresh machine and downloads the Gradle build tool and every Android library the app needs from public package servers, mostly Maven Central. On PR 42 the check failed because Maven Central answered "429 Too Many Requests" while the build was downloading three ordinary libraries. Sonatype, which runs Maven Central, counts its limits per organisation or per shared outbound address, so GitHub's shared runners can be throttled because of other people's traffic. Sonatype's own advice is to cache dependencies so that short-lived CI machines do not download them again, and not to retry aggressively.

## Clarifications

### Session 2026-12-11

- Q: Should the Android check also keep the emulator image between runs? → A: Yes. Keep the Android system image and a booted emulator snapshot between runs too, not only Gradle's libraries (Chris, decision card).
- Q: How much cache storage may the repository use in total? → A: At most about 7 GB across all caches (pnpm, uv, Playwright, Gradle, emulator), not only the new ones (Chris, Dec 10 7:11 PM ET).
- Q: The Android copies measured 3.82 GB (system image 1.65 GB of it, saving about 8 s a run); keep caching the system image? → A: Yes, keep it (Chris, Dec 10 8:36 PM ET). SC-004's Android figure is raised to 4 GB; the 7 GB total stands.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Android check does not depend on Maven Central for every run (Priority: P1)

Chris (and every agent thread) opens or updates a pull request that touches the frontend. The Android shell check builds the app from libraries that an earlier run already downloaded and kept, so a throttled or slow Maven Central does not turn the check red.

**Why this priority**: A red Android check blocks "CI summary", which blocks every frontend pull request. This is the failure that happened on PR 42.

**Independent Test**: Run the Android shell check twice with no change to the Android build files. The second run restores the kept libraries and the build tool, finishes the Gradle build without downloading any of them again, and passes.

**Acceptance Scenarios**:

1. **Given** a previous Android check run on `main` saved the libraries and the build tool, **When** a pull request's Android check runs with the same Android build files, **Then** it restores them before building and downloads none of the already kept files.
2. **Given** a pull request changes an Android build file (a dependency version, the build tool version, a Capacitor plugin), **When** its Android check runs, **Then** the check still passes, downloading only what is new, and a fresh kept copy matching the new build files becomes available.
3. **Given** no kept copy exists yet (first run, or the copy expired), **When** the Android check runs, **Then** it behaves exactly as today: it downloads everything and passes when the servers answer.

---

### User Story 2 - Release Android builds use the same kept libraries (Priority: P2)

When a release tag or a manual dispatch builds the installable Android app (the device-builds workflow from spec 031), that build also restores the kept libraries and build tool instead of downloading them all again.

**Why this priority**: Release builds are rarer than pull request checks, but a 429 there blocks a release. It depends on spec 031 being on `main`.

**Independent Test**: Trigger the device-builds workflow by hand after a kept copy exists; its Android job log shows the copy restored and the release build passes.

**Acceptance Scenarios**:

1. **Given** the device-builds workflow is on `main`, **When** its Android job runs, **Then** it restores and, where needed, saves the kept libraries and build tool the same way the Android shell check does.
2. **Given** the device-builds workflow is not yet on `main` when this feature is built, **When** this feature's pull request is opened, **Then** it changes only the workflows on `main`, and the device-builds thread is told what to add so the two pull requests do not conflict.

---

### User Story 3 - The emulator starts from a kept image and snapshot (Priority: P3)

The Android shell check boots its test emulator from a kept system image and a saved, already booted emulator snapshot, instead of downloading the image from Google and cold-booting it on every run.

**Why this priority**: It is not what failed on PR 42, but it shortens every Android check and removes one more download from each run.

**Independent Test**: Run the Android shell check twice with the same emulator settings. The second run restores the image and snapshot, does not download the system image, boots from the snapshot, and the smoke test passes with the same results as a cold boot.

**Acceptance Scenarios**:

1. **Given** a kept emulator image and snapshot exist for the current emulator settings, **When** the Android check runs, **Then** it restores them, skips the system image download, and the smoke test passes.
2. **Given** none exists (first run, expired, or the emulator settings changed), **When** the Android check runs, **Then** it creates the emulator as today, saves a fresh image and snapshot for later runs, and the smoke test passes.
3. **Given** a run restored a snapshot, **When** the smoke test finishes, **Then** the kept snapshot is not overwritten by that run's state, so every run starts from the same clean point.

---

### Edge Cases

- **Kept copy is stale or partly wrong**: the build must still succeed, because the build tool only uses kept files that match what it needs and downloads the rest.
- **Kept copy cannot be restored or saved** (cache service down, storage full): the job carries on and builds as it does today; a cache problem alone never fails a check.
- **Storage limit**: the repository's cache storage is shared with the existing pnpm, uv and Playwright caches. Total use must stay at or under 7 GB; GitHub's own 10 GB eviction is only a backstop.
- **Closed pull requests**: copies saved by a pull request are useless once it is merged or closed and must not keep counting against the 7 GB.
- **Pull requests from many branches**: a copy saved by one pull request is not visible to other pull requests, so a copy saved by runs on `main` must exist for pull requests to benefit.
- **Broken or mismatched emulator snapshot** (for example after the runner image's emulator version changes): the check must still boot and pass, falling back to a cold boot, and the next save replaces the bad copy.
- **Disk space**: restoring the emulator copy must fit next to the existing "free disk space" step; the 2 GB emulator disk size stays as it is.
- **iOS**: the iOS check does not use Gradle and keeps running only on release tags and manual dispatch; this feature adds no iOS runs.
- **No retries added**: the fix must not add automatic retry loops against Maven Central, as Sonatype asks.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Every CI job on `main` that runs a Gradle build MUST restore a kept copy of the Gradle build tool and the downloaded Android libraries before the build, when one exists.
- **FR-002**: The kept copy MUST be identified by the contents of the Android project's build files (the Gradle build scripts, Gradle properties and the build tool version file), so a change to any of them produces a new copy. When no copy matches exactly, the job MUST restore the most recent older copy for the same runner type, so a dependency bump downloads only what changed.
- **FR-003**: A run MUST save a new kept copy only when none matched its build files exactly. Runs on `main` thereby keep a copy that every pull request can restore; a pull request that changes the build files saves one copy that its own later pushes reuse.
- **FR-004**: A failure to restore or save the kept copy MUST NOT fail the job.
- **FR-005**: Every third-party CI action added or used for this MUST be pinned to a full commit SHA with its version in a comment, as the rest of the repo's workflows are.
- **FR-006**: The feature MUST NOT add automatic retries of dependency downloads, and MUST NOT add or change any iOS run.
- **FR-007**: A repo test MUST fail if a job that runs a Gradle build has no Gradle caching configured, so a future Android job cannot forget it.
- **FR-008**: The device-builds Android job MUST get the same caching: in this pull request if spec 031's workflow is on `main` before this pull request is ready, otherwise through spec 031's own pull request, coordinated with that thread.
- **FR-009**: The Android shell check MUST keep the Android emulator system image and the emulator (its virtual device and a booted snapshot) between runs, identified by the emulator settings (API level, architecture, image type, disk size) and the runner's operating system, and MUST restore them before starting the emulator.
- **FR-010**: When no emulator copy exists, the check MUST create one from a clean boot and save it; runs that restore a copy MUST NOT save their own end state over it.
- **FR-011**: The repository's total cache use MUST stay at or under 7 GB. Caches saved by a pull request MUST be deleted when it is merged or closed, and a scheduled clean-up MUST delete least recently used caches (pull request caches first, then `main`'s) until the total is at or under 7 GB.
- **FR-012**: The clean-up MUST print the total before and after and each cache it deleted, and MUST NOT fail a pull request's checks.

### Key Entities

- **Kept emulator copy**: the Android system image plus the virtual device and its booted snapshot for one set of emulator settings; restored before the smoke test, saved only by the run that created it.
- **Kept Gradle copy**: the downloaded Gradle build tool and Android libraries for one set of Android build files, saved after a run and restored before later runs; identified by a fingerprint of those build files and by the runner's operating system.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: On a second Android shell check run with unchanged Android build files, zero Gradle library or build tool downloads come from public package servers (shown in the run log).
- **SC-002**: The Android shell check's Gradle build step takes at least 30% less time on a run that restores a kept copy than on a run without one.
- **SC-003**: Over the first 10 frontend pull request runs after merge, no Android check fails because of a 429 or another download error from Maven Central.
- **SC-004**: The kept Gradle and emulator copies together use no more than 4 GB, and the repository's total cache use is at or under 7 GB after every scheduled clean-up.
- **SC-005**: On a run that restores the emulator copy, the time from starting the emulator step to the smoke test starting falls by at least 30% compared with a cold run, and the system image is not downloaded.

## Assumptions

- GitHub Actions' built-in cache service is used: 10 GB per repository by default, entries not used for 7 days are removed, and the oldest are removed first when the limit is reached. Copies saved on `main` (the default branch) or on a pull request's base branch can be restored by that pull request; copies saved by a pull request run are visible only to re-runs of that same pull request (GitHub docs, "Dependency caching reference").
- The emulator copy is only for the Android shell check; the device-builds Android job builds an APK and runs no emulator.
- Frontend changes merge to `main` often enough (the Android check runs on every frontend push to `main`) that a recent copy usually exists.
- Spec 031 (device builds, PR 44) may still be open when this ships; FR-008 covers both orders.
- The clean-up runs in GitHub Actions with the workflow's own token, given permission to manage caches for that workflow only. This feature does not change the repository's cache eviction setting; that is a repository admin setting for Chris (GitHub's docs give 10 GB as the default and do not say whether it can be set lower).
