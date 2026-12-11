# Feature Specification: Cache Android build dependencies in CI

**Feature Branch**: `032-gradle-ci-cache`

**Created**: 2026-12-11

**Status**: Draft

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

### Edge Cases

- **Kept copy is stale or partly wrong**: the build must still succeed, because the build tool only uses kept files that match what it needs and downloads the rest.
- **Kept copy cannot be restored or saved** (cache service down, storage full): the job carries on and builds as it does today; a cache problem alone never fails a check.
- **Storage limit**: the repository's cache storage is shared with the existing pnpm, uv and Playwright caches; the Android copy must be small enough that it does not push those out on every run.
- **Pull requests from many branches**: a copy saved by one pull request is not visible to other pull requests, so a copy saved by runs on `main` must exist for pull requests to benefit.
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

### Key Entities

- **Kept Gradle copy**: the downloaded Gradle build tool and Android libraries for one set of Android build files, saved after a run and restored before later runs; identified by a fingerprint of those build files and by the runner's operating system.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: On a second Android shell check run with unchanged Android build files, zero Gradle library or build tool downloads come from public package servers (shown in the run log).
- **SC-002**: The Android shell check's Gradle build step takes at least 30% less time on a run that restores a kept copy than on a run without one.
- **SC-003**: Over the first 10 frontend pull request runs after merge, no Android check fails because of a 429 or another download error from Maven Central.
- **SC-004**: The kept Android copy uses no more than 1.5 GB of the repository's 10 GB cache storage.

## Assumptions

- GitHub Actions' built-in cache service is used: 10 GB per repository by default, entries not used for 7 days are removed, and the oldest are removed first when the limit is reached. Copies saved on `main` (the default branch) or on a pull request's base branch can be restored by that pull request; copies saved by a pull request run are visible only to re-runs of that same pull request (GitHub docs, "Dependency caching reference").
- The Android emulator system image (downloaded from Google, not Maven Central) is out of scope; only Gradle's build tool and libraries are kept.
- Frontend changes merge to `main` often enough (the Android check runs on every frontend push to `main`) that a recent copy usually exists.
- Spec 031 (device builds, PR 44) may still be open when this ships; FR-008 covers both orders.
