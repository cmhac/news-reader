# Feature Specification: Speed up pre-push and CI checks

**Feature Branch**: `065-speed-up-checks`

**Created**: 2026-12-14

**Status**: Implemented

**UI impact**: none

**Input**: User description: "Speed up pre-push and CI checks" (GitHub issue 128, from the Dec 13-14 workflow audit of 21 feature threads). Chris wants pre-push sped up.

## Background

An audit of 21 feature threads (specs 034 to 063) found that the full frontend suite (layout check, browser tests, accessibility checks) runs twice for every push: once in the local pre-push hook and again in CI, where it runs the same commands. Local runs take about 9 minutes, CI's Frontend gates about 11 minutes, and the final commit waits a median of 20 minutes before CI starts. The audit found:

- Every real layout, browser-test or accessibility failure seen locally would also have failed in CI, so the local full run caught nothing CI would have missed.
- About 10 of the 13 failed local runs were environment problems (Docker or the database CLI missing, a leftover dev server, a widened scope after merging main, a stale recording record), not code problems.
- CI caught 10 failures the local run could not, mostly because main moved after the local run (five were a stale visual QA report).
- In CI the visual QA report and recording-link checks run last, about 10 minutes in, so a stale report fails only after the whole suite has run.
- Frontend gates also run on pull requests with no UI change (a tooling-only PR ran them for 10.6 minutes).

Report: https://claude.ai/artifact/62gvxwpDy7otUJvNP1vKy2

## Clarifications

### Session 2026-12-14

- Q: Should pre-push still run any Playwright or Snug? → A: No. Pre-push keeps only cheap guards (push guard, spec check, lefthook drift, secrets); the full frontend suite stays in CI and agents run it by hand during visual QA.
- Q: When must the QA report and recording be current? → A: CI checks them first on every push. While the pull request is a draft a stale report is a warning; once it is marked ready it is a hard failure. Merging main does not make the report stale unless the feature's own screen files changed.
- The coordinator approved this spec under Chris's delegation, including the constitution amendment (principle X and Development Workflow steps 5 and 6); Chris merges.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Pushing a branch is quick (Priority: P1)

An agent (or Chris) finishes a feature and pushes. The pre-push step runs only checks that finish in about a minute and that CI would not do better, so the push completes quickly and the pull request's CI starts sooner.

**Why this priority**: This is the direct ask: the 9-minute local suite duplicates CI and fails mostly on local environment problems.

**Independent Test**: Push a branch with frontend changes from a machine with no Docker, no database CLI and no free dev-server port; the push is not blocked by those, and the hook finishes in under 2 minutes of its own checks.

**Acceptance Scenarios**:

1. **Given** a branch with frontend changes, **When** it is pushed, **Then** the pre-push step does not run the full layout, browser-test or accessibility suites.
2. **Given** a branch with changes, **When** it is pushed, **Then** the push is still refused for a non-fast-forward push to main, a skipped commit hook, or other guard rules that need no heavy tooling.
3. **Given** the same branch, **When** CI runs, **Then** the full frontend suite still runs there and blocks the pull request on failure.

---

### User Story 2 - CI fails fast and in the right order (Priority: P1)

When a pull request is pushed, CI runs the cheap, most-likely-to-fail checks first, including the visual QA report and recording-link checks, so a stale report or missing recording link is reported within the first minutes instead of after about 10.

**Why this priority**: Five of CI's ten uncatchable failures were a stale QA report found only after the full suite.

**Independent Test**: Push a pull request whose QA report is stale; CI reports that failure before the layout and browser suites have started.

**Acceptance Scenarios**:

1. **Given** a pull request with a stale QA report, **When** CI runs, **Then** the failure shows within 3 minutes of the job starting and the heavy suites do not run (or are cancelled).
2. **Given** a passing pull request, **When** CI runs, **Then** every check that ran before still runs, only reordered.

---

### User Story 3 - No wasted frontend runs (Priority: P2)

Pull requests that do not change what a screen shows (tooling, workers, database, docs) do not pay for the full frontend suite, and merging main into a feature branch does not force a new QA report and recording unless the feature's own screens are affected.

**Why this priority**: Saves minutes on non-UI pull requests and removes the re-record loop after main moves.

**Independent Test**: Open a tooling-only pull request; the frontend suite is skipped or limited. Merge main (with unrelated changes) into a UI branch; its QA report and recording stay valid.

**Acceptance Scenarios**:

1. **Given** a pull request that changes only files outside the frontend scope, **When** CI runs, **Then** the Frontend gates job is skipped and the summary check still passes.
2. **Given** a UI branch whose QA report matches its own changed files, **When** main is merged in and none of those files change, **Then** the report is still current and no re-record is required.
3. **Given** a pull request marked ready for review, **When** CI runs, **Then** the report and recording are verified as current against the final head.

---

### User Story 4 - Shorter frontend run in CI (Priority: P3)

The browser tests are split so the Frontend gates job finishes noticeably faster than the current 11-minute median.

**Why this priority**: Shortens every UI pull request, but only if the earlier stories do not already make it fast enough.

**Independent Test**: Compare Frontend gates wall time on a UI pull request before and after.

**Acceptance Scenarios**:

1. **Given** a UI pull request, **When** CI runs, **Then** the frontend checks finish in under 8 minutes at the median.

---

### Edge Cases

- A push that changes `tooling/**` or the gates themselves: the tooling tests still run locally and in CI.
- Agents following old docs (converge-before-push step 4 says to refresh the QA report before pushing): the docs are updated so the new timing is the rule everywhere, and a hook or doc test fails if they disagree.
- A frontend failure that used to be caught only locally by a developer iterating: they can still run `pnpm gate snug` and the Playwright suites by hand, and the visual-qa skill still requires them during UI work.
- CI sharding or reordering must not hide a failure: the single `CI summary` check still fails if any part fails or is skipped by mistake.
- Concurrent merges that change a branch's scope after the last push: scope is computed against main in CI.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The pre-push step MUST NOT run the full layout (Snug), browser (Playwright) or accessibility suites, and MUST NOT need Docker or the database CLI unless the push changes database files.
- **FR-002**: The pre-push step MUST keep only the rules that need no heavy tooling (no non-fast-forward push to main, contract version and migration-test checks, and the database check only when database files changed); the commit hooks keep their spec check, drift check and secrets scan. Pre-push runs no Playwright or Snug, not even targeted.
- **FR-003**: CI MUST continue to run the full frontend suite (layout, browser, accessibility) as a required part of the summary check for any pull request that changes the frontend.
- **FR-004**: In CI, the visual QA report check and the recording-link check MUST run before the layout and browser suites, and a failure there MUST stop the heavy suites. While the pull request is a draft, a stale report or missing link is reported as a warning and does not fail; once the pull request is marked ready it is a hard failure.
- **FR-005**: CI MUST run its cheap checks (format, lint, types, unit tests, coverage) before the heavy ones.
- **FR-006**: The Frontend gates job MUST be skipped for pull requests that change nothing in the frontend scope, and the summary check MUST pass in that case.
- **FR-007**: A visual QA report MUST remain valid when main is merged in and none of the feature's own changed screen files change; the staleness check compares the feature's changed files against main, not the merge result as a whole.
- **FR-008**: The report and recording MUST be verified as current when the pull request is marked ready for review (and on any later push), not required to be re-recorded at every merge of main.
- **FR-009**: CI SHOULD split the browser tests so the frontend job's median time falls below 8 minutes; if splitting does not help measurably, the plan records why it was not kept.
- **FR-010**: The docs and skills that describe pre-push timing (`CLAUDE.md`, the constitution's Development Workflow, the visual-qa and watch-ci skills, the converge-before-push tests, tooling README) MUST describe the new behaviour and agree with one another, with a test failing if they drift.
- **FR-011**: The change MUST be recorded in a short report in the spec folder with before and after timings, measured on real runs.

### Key Entities

- **Pre-push step**: the local gate on `git push`; a short list of cheap checks.
- **CI frontend job**: the required job that runs the full layout, browser and accessibility suites.
- **QA report and recording record**: the files showing a UI change was reviewed and recorded, tied to the changed files.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A push of a frontend branch finishes its local checks in under 2 minutes, with no need for Docker, the database CLI or a free dev-server port.
- **SC-002**: A stale QA report or missing recording link fails CI within 3 minutes of the job starting.
- **SC-003**: Frontend gates run time on UI pull requests has a median under 8 minutes (from 11.2).
- **SC-004**: A tooling-only or worker-only pull request spends no time in frontend suites.
- **SC-005**: Merging main into a UI branch with unrelated changes causes no QA report or recording redo in at least 9 of 10 cases.
- **SC-006**: No increase in failures that reach main: the same set of checks still blocks every merge.

## Assumptions

- This is a tooling and documentation change; no screens change, so no visual QA or mockups apply.
- Constitution Development Workflow steps 5 and 6 and principle X ("Gates run the same everywhere") are reworded by this spec. Principle X describes hooks and CI running "the same checks"; it needs a wording amendment (MINOR or PATCH) that Chris must approve and merge. This is flagged for the coordinator and Chris.
- Chris keeps merging all pull requests; the required check on main stays `CI summary`.
- The audit numbers are accepted as the baseline; after-timings are measured on this pull request's own runs and later ones.
- Cloud threads may skip the heavy local tooling, so the guidance for them (Docker, `PW_CHROMIUM_PATH`) shrinks to what is still needed.
