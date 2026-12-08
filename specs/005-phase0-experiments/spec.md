# Feature Specification: Phase 0 experiments

**Feature Branch**: `claude/project-thread-rh9ttd` (spec number 005; the Spec Kit git extension is not installed, so there is no numbered branch)

**Created**: 2026-12-08

**Status**: Draft

**UI impact**: none

**Input**: User description: "Run the three phase 0 experiments from the implementation plan and write up the results in a note: (1) can a cloud thread create, edit and export a Claude Design artifact with nobody watching; (2) time iOS and Android CI jobs on real GitHub runners and estimate monthly cost against the $12 GitHub Free credit; (3) confirm GitHub's video upload cap. Also record the known finding that threads cannot post video to pull requests."

## Overview

The plan makes three decisions on guesses that phase 0 is meant to replace with measurements: who makes mockups, where iOS tests run, and how recordings reach pull requests. This feature measures each one and writes the answers into a single results note, `docs/experiments/phase0-results.md`. The note is the deliverable. It contains no product code.

The readers are Chris, who approves the results, and the other phase 0 features (003 agent-skills-and-hooks, 002 ci-checks, 004 environments-and-release), which run in parallel and own `CLAUDE.md`, the skills, and the workflows. This feature does not edit their files. It gives them the answers through the note, and the coordinator carries them across. Throwaway experiment code (a sample Capacitor project, workflow files) lives on a scratch branch or under `docs/experiments/` only as evidence, and never in `apps/`, `packages/` or `services/`.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Know whether threads can make mockups (Priority: P1)

A cloud thread, with nobody watching, tries to create a Design artifact (from the account's Design artifact type), edit it, and export a copy that can be committed to a spec's `design/` folder.

**Why this priority**: Chris decided this is settled in phase 0 and not reopened. The `design-mockups` skill and the spec gate in phase 1 depend on the answer.

**Independent Test**: The note records, for each step (create, edit, export, commit), whether it worked from a cloud thread, with the tool calls used and any error text.

**Acceptance Scenarios**:

1. **Given** a cloud thread with the artifact tools, **When** it creates a small Design artifact of a sample feed screen, **Then** the note says whether it was created, links it, and records what the thread could and could not see of the result.
2. **Given** the artifact exists, **When** the thread edits it and exports a copy (HTML and a PNG if possible), **Then** the note says which export routes worked and where the files landed.
3. **Given** a working export, **When** the thread commits the copy to a `design/` folder in a scratch location, **Then** the note records the exact steps so the `design-mockups` skill can follow them.
4. **Given** any step fails, **When** the failure is recorded, **Then** the note states the fallback already decided (Chris makes or approves the mockups and a thread exports and commits them) and what that thread-side export still needs.

---

### User Story 2 - Know what iOS and Android CI cost (Priority: P1)

A throwaway sample Capacitor app is built and smoke-tested on real GitHub-hosted runners (macOS for iOS, Linux for Android), several times, and the durations are timed per phase (setup and install, build, simulator or emulator boot, test).

**Why this priority**: The plan's iOS policy (labeled pull requests, release tags and weekly on main) rests on an unmeasured 20-minute guess and on the $12 credit.

**Independent Test**: The note has a table of measured minutes per job and phase with at least three runs each, the billed cost of each job read from the repository's Actions usage, and a monthly estimate for the decided policy and for the alternatives.

**Acceptance Scenarios**:

1. **Given** the sample app, **When** the Android job runs on a Linux runner at least three times, **Then** the note records cold and cached durations per phase.
2. **Given** the sample app, **When** the iOS job runs on a macOS runner at least three times, **Then** the note records the same, and says how much of the time is the Xcode build and simulator boot.
3. **Given** the measurements and GitHub's published per-minute prices, **When** the monthly estimate is computed, **Then** the note shows it for the decided policy, for nightly iOS, and for iOS on every client pull request, against the $12 credit, and confirms from the account's billing page that $12 is the real allowance for this repository.
4. **Given** the measured numbers differ from the plan's 20-minute guess, **When** the note is written, **Then** it says so and names the plan sentence to update.

---

### User Story 3 - Confirm the video cap and how recordings reach pull requests (Priority: P1)

A test upload confirms the maximum video size GitHub accepts on this account, and the note records the known finding that threads cannot post video to pull requests at all.

**Why this priority**: The recording script splits clips by this cap, and the UI recording rule (constitution VII) is only workable if the posting route is known.

**Independent Test**: The note states the largest accepted and smallest rejected size, how it was tested, and the routes available for posting video from a thread, from Chris's machine, and from CI.

**Acceptance Scenarios**:

1. **Given** the published cap (10 MB on free plans, 100 MB on paid, per GitHub docs), **When** test clips just under and just over 10 MB are uploaded from a route that works, **Then** the note records which were accepted and the exact limit observed.
2. **Given** the earlier finding that `gh pr comment --attach` uses GraphQL, which the thread sandbox blocks (HTTP 403), **When** the note is written, **Then** it states that threads cannot post video to pull requests, and lists the routes that remain: Chris runs `gh pr comment N --attach` from his own machine, or the recordings are uploaded as a CI artifact and linked.
3. **Given** the thread cannot post video, **When** one alternative route (a REST-only route, a CI-artifact link, or a release asset) is tested, **Then** the note records whether it plays inline in a comment and what it needs.

---

### User Story 4 - Results reach the features that need them (Priority: P2)

The note ends with a short "what to change" list: which sentence in `CLAUDE.md`, which skill and which plan paragraph each result affects, so the owning features can apply them.

**Why this priority**: The phase 0 gate requires the results written into `CLAUDE.md` and the skills, but other features own those files.

**Independent Test**: Every result in the note maps to a named target file or plan section, and the coordinator can hand each to its owner without further research.

**Acceptance Scenarios**:

1. **Given** the three results, **When** the note is finished, **Then** each has a "change this" entry naming the target (for example `.claude/skills/design-mockups`, `CLAUDE.md` recording rule, the plan's Native shell tests paragraph).

### Edge Cases

- A Design artifact can be created but not exported, or exported only as a screenshot. The note records exactly which formats worked.
- Runner timings vary with load and cache state. The note keeps every run, not an average only, and marks cold and cached runs apart.
- The macOS job fails for reasons unrelated to timing (signing, simulator availability). The note records the failure, what was changed to proceed, and does not hide the failed minutes, because they are billed.
- Billing shows a different allowance than $12, or private repositories are charged differently. The note reports the observed numbers and flags the plan's figure as wrong.
- GitHub's observed video cap differs from its docs. The observed value wins, and the docs page is cited beside it.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The feature MUST produce `docs/experiments/phase0-results.md` with one section per experiment, each stating the question, the method, the raw results, the conclusion, and a "what to change" list.
- **FR-002**: The Design artifact experiment MUST be run from a cloud thread with nobody watching, and MUST record each tool call that worked or failed.
- **FR-003**: The CI timing experiment MUST measure at least three runs each of an Android job and an iOS job on real GitHub-hosted runners, with per-phase durations.
- **FR-004**: The cost estimate MUST use measured durations, GitHub's published per-minute prices (checked at the time of writing and cited), and the billed usage shown by GitHub, and MUST cover the decided iOS policy and two alternatives.
- **FR-005**: The video experiment MUST test files near the published cap and record the observed limit, and MUST include the known finding that threads cannot post video to pull requests.
- **FR-006**: The feature MUST NOT edit `CLAUDE.md`, `.claude/`, `.github/workflows/` that other features own, `lefthook.yml` or `tooling/scopes.yaml`. Experiment workflows run from a scratch branch and are removed or left unmerged.
- **FR-007**: The feature MUST NOT run any job that costs money until Chris has approved this spec, and MUST stay within a stated spending ceiling (SC-004).
- **FR-008**: Every experiment artifact (workflow runs, uploads, the scratch Design artifact) MUST be linked from the note so the results can be checked.
- **FR-009**: No secrets, signing material or tokens appear in the note, the scratch code or the workflow logs.

### Key Entities

- **Results note**: the single deliverable, `docs/experiments/phase0-results.md`.
- **Experiment evidence**: links to workflow runs, the scratch Design artifact, and test uploads.
- **Change list**: the note's final section mapping each result to a file or plan section owned by someone else.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: The Design artifact question has a yes, no, or partly answer for each of create, edit, export and commit, each backed by a recorded tool call.
- **SC-002**: At least three iOS and three Android runs are timed and linked, and a monthly cost estimate for three iOS policies sits beside the $12 credit.
- **SC-003**: The video cap is stated as an observed number with the test that found it, and the thread posting limitation is stated plainly.
- **SC-004**: All paid runner usage for this feature stays under $3 of the $12 monthly credit. If the macOS runs would exceed that, the thread stops and asks Chris.
- **SC-005**: Every result has a named target for the feature that owns it.

## Assumptions

- The repository is private on GitHub Free, so macOS minutes are drawn from the account's Actions allowance. The note verifies this against the billing page instead of assuming it.
- The scratch Capacitor sample is a plain Ionic React or Capacitor starter, not the real client, because native projects do not exist until phase 3.
- Runner cost is read from published prices plus the repository's Actions usage page. If a thread cannot read billing, Chris is asked to read the number from his browser.
- The posting-video limitation (GraphQL blocked in threads) is already established in earlier work and is recorded, not re-tested.
- Anything the thread cannot do alone (for example, an export that needs the Claude desktop app) is reported as a result of the experiment, not worked around by asking Chris to do it for the thread.
