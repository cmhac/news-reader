# Feature Specification: Cut CI minutes and CI flakes

**Feature Branch**: `094-ci-minutes-and-flakes`

**Created**: 2026-12-16

**Status**: Approved by Chris (Dec 16 2026, 3:56 PM ET, pre-approved in the thread, no stop after specify and clarify)

**UI impact**: none

**Input**: User description: "Cut GitHub Actions minutes and CI flakes (GitHub issue 168, proposals 1 to 3 of the audit at https://claude.ai/artifact/HBstzSGKS7rudD5qCUiwDd). (1) When a pull request is marked ready for review, CI runs only the early checks and the summary, because the commit already passed as a draft. Every push to a pull request and every push to main still runs everything, including all three Playwright shards. (2) Fix the browser install step that failed with a 403 from packages.microsoft.com on PR 167. (3) Fix the flaky Feed tests 'loads older items as the end comes into view' and 'Show older items' (40 rows expected, 30 seen, on main 3022c36 and PR 172), and try a faster unit test setup for the 88 to 121 jsdom boots per run."

## Clarifications

### Session 2026-12-16

- Q: Should pushes to main skip the Playwright shards (audit proposal 4)? → A: No. Every push to main keeps running all checks, including the three shards (Chris).
- Q: How does the ready run know the commit already passed full CI? → A: It looks up the check results GitHub holds for that exact commit and takes the cheap path only if a CI summary check passed there (a cheap ready run's own green summary counts, because it rests on the earlier full run); otherwise it runs everything (answered by the thread under Chris's pre-approval; the safe default is a full run).
- Q: Which unit test speedups may be kept? → A: Only one that keeps all tests passing over 3 full runs; try shared environment first, then the virtual-machine pool, else leave as is.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Marking a pull request ready does not re-run everything (Priority: P1)

An agent finishes a feature as a draft pull request, CI passes on the final commit, and the agent marks the pull request ready for review. Today that starts a second full CI run on the same commit (about 27 job-minutes for a frontend change). After this feature, the ready event runs only the early checks (the visual QA report and the recording link, which are strict once a pull request is ready) and the CI summary. The summary still reports pass or fail for the commit.

**Why this priority**: Repeat runs on an unchanged commit were about 600 job-minutes in two days, roughly 31% of all CI minutes, and are the largest saving in the audit.

**Independent Test**: Mark a draft pull request that already passed ready for review. Only the early checks and CI summary run, and the summary is green. Then push a new commit to the same pull request: all gates run in full.

**Acceptance Scenarios**:

1. **Given** a draft pull request whose last commit passed full CI, **When** it is marked ready, **Then** only the early checks and CI summary run, and the strict QA report and recording-link rules are applied.
2. **Given** a ready pull request with a stale QA report, **When** it is marked ready, **Then** CI summary fails, as today.
3. **Given** a pull request that is opened already ready, **When** CI starts, **Then** every gate runs in full.
4. **Given** a draft whose last commit has no completed full CI run (it failed or was cancelled), **When** it is marked ready, **Then** every gate runs in full.
5. **Given** any push to a pull request branch or to main, **When** CI starts, **Then** every gate runs in full, including all three Playwright shards.

---

### User Story 2 - The browser install no longer fails on a mirror error (Priority: P1)

CI jobs that need Chromium install it together with the system packages it needs. On PR 167 that step failed in 14 seconds because the package list from packages.microsoft.com answered 403 and the system refused it as unsigned. The repository does not need that source. After this feature, a failure of that one mirror does not fail the job, and a brief outage of the normal Ubuntu mirrors is retried before the job fails.

**Why this priority**: It is the only failure in the audit that nothing in the pull request could cause or fix, and threads cannot re-run jobs, so each one needs Chris.

**Independent Test**: Simulate the 403 from the Microsoft source (a test double for the install step); the step still succeeds. Simulate two transient failures from the Ubuntu mirror; the step retries and succeeds. Simulate three: the step fails with the mirror's message.

**Acceptance Scenarios**:

1. **Given** the Microsoft package source is present on the runner and returns 403, **When** the browser step runs, **Then** the source is ignored and the install succeeds.
2. **Given** the system package install fails twice then succeeds, **When** the browser step runs, **Then** the job passes.
3. **Given** the install fails three times, **When** the browser step runs, **Then** the job fails and shows the last error.
4. **Given** a trial shows Chromium runs on the runner without the extra system packages, **When** this is confirmed on a pull request, **Then** the step skips the system package install, otherwise it keeps it.

---

### User Story 3 - Feed tests stop failing on a busy runner (Priority: P2)

The unit tests "loads older items as the end comes into view" and "Show older items" wait up to 5 seconds for 40 rows to render and sometimes see only 30. They failed on main (3022c36, Dec 15) and on PR 172 (Dec 16). After this feature, those tests wait for the actual condition rather than a short time limit, and the unit test run builds the test browser environment fewer times if that is safe.

**Why this priority**: Two failures in two days, each costing a re-run by Chris, and each a failed run on main or a pull request.

**Independent Test**: Run the two tests many times in a row and under artificial CPU load; none fails. Run the whole unit suite with the faster setup; every test passes and the coverage numbers do not drop.

**Acceptance Scenarios**:

1. **Given** the runner is slow, **When** older items load, **Then** the tests pass once the rows appear, however long that takes within the test's own limit.
2. **Given** the faster test setup is tried, **When** any test fails because of shared state between files, **Then** the setup is not kept and the original setup stays.
3. **Given** the faster test setup passes, **When** CI runs, **Then** the unit test step of Frontend gates is shorter than before, with the measured numbers written in the pull request.

---

### Edge Cases

- A pull request is converted to draft and marked ready again on the same commit: the ready run is cheap again; a new commit forces a full run.
- The base branch moved after the draft passed: a ready run that is cheap still reports the earlier full result, so the first push after merging main runs everything again (as today).
- Only some jobs of the earlier full run passed: treated as "no completed full run", so everything runs.
- Merging main into a branch is a new commit, so it runs in full.
- A re-run of CI by hand always runs in full.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: When a pull request is marked ready for review and its latest commit already has a completed, fully green CI run, CI MUST run only the early checks (visual QA report and recording link, strict) and CI summary.
- **FR-002**: In every other case (opened ready, new commit, push to main, no completed green full run on that commit, a manual re-run), CI MUST run every gate that the changed files call for, including all three Playwright shards.
- **FR-003**: CI summary MUST still pass or fail correctly on the ready run, and the skipped gates MUST show as skipped, not as passed.
- **FR-004**: The ready-event decision MUST be defined in one place (the scopes definition or the CI workflow), covered by a test in the workflow-rules tests, and described in `tooling/README.md` and CLAUDE.md.
- **FR-005**: The browser install step MUST NOT fail because of the Microsoft package source, and MUST retry the system package install up to 3 times before failing.
- **FR-006**: The browser install step MUST drop the system package install only if a trial on a pull request shows every job that uses it passes without it; the trial result MUST be recorded in the spec's research notes.
- **FR-007**: The two Feed tests MUST wait for the rendered rows by condition and MUST NOT depend on a fixed short timeout that a busy runner can exceed.
- **FR-008**: The unit test setup MAY share the test browser environment across files only if the full unit suite passes, repeated at least 3 times, with no coverage drop; otherwise it MUST stay as it is.
- **FR-009**: No test, coverage floor, layout baseline or timeout limit is removed, skipped or relaxed to make any of this pass.

### Key Entities

- **CI run on a commit**: the checks started by one event; a full run covers every gate for the changed files, an early-only run covers the QA report, recording link and summary.
- **Ready event**: a pull request moving from draft to ready for review.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Marking a passed draft ready starts at most 3 short jobs, taking under 2 minutes in total, instead of a run of about 27 job-minutes.
- **SC-002**: Over the first two weeks after merging, repeat CI runs of an unchanged commit use under 5% of CI minutes, down from about 31%.
- **SC-003**: No browser-install failure from a package mirror 403 in the first two weeks; a transient mirror failure is retried and passes.
- **SC-004**: The two Feed tests pass 50 runs in a row, including under CPU load.
- **SC-005**: Every push to main still runs all gates, including 3 Playwright shards (unchanged).

## Assumptions

- The audit numbers (artifact above) are accurate for Dec 14 to 16.
- Pull requests are marked ready by the agent that ran full CI on the final commit, per CLAUDE.md workflow step 6.
- A completed full run on the same commit is found through the CI check results GitHub keeps for that commit.
- Chris pre-approved this spec; no stop for approval follows specify and clarify.
- Out of scope: skipping shards on main (declined), runner sizes, Supabase image caching, shard rebalancing, any app or UI change.
