# Feature Specification: CI checks

**Feature Branch**: `claude/project-thread-tolau2` (spec number 002; the Spec Kit git extension is not installed, so there is no numbered branch)

**Created**: 2026-12-08

**Status**: Draft (awaiting Chris's approval)

**UI impact**: none

**Input**: User description: "Phase 0 CI for pull requests in cmhac/news-reader: one workflow scoped by tooling/scopes.yaml, every local gate re-run so a skipped hook shows as a red check, one aggregate required check, CODEOWNERS for protected files, and detect-only checks for force-push to main and agent merges, because GitHub Free private repos have no branch protection."

## Overview

The Lefthook hooks from spec 001 run on the machine that commits and pushes. An agent or a person can skip them (`--no-verify`, hooks never installed, hooks turned off). CI is the backstop: it runs the same checks, with the same pinned versions, on GitHub, where they cannot be skipped. Constitution principle X says gates run the same everywhere; this feature makes that true for pull requests.

GitHub Free gives a private repository no branch protection, no rulesets and no required reviews. CI therefore cannot stop a bad push to `main` or an agent merge. It can only make them visible fast. This feature builds every check that is possible on the free plan, says plainly which rules it can only detect, and proposes the best honest signal for agent merges.

The people involved are Chris, who reviews and merges every pull request, and the agent threads that open them. Success means: a pull request whose hooks were skipped is visibly red; Chris can look at one check and know whether the pull request is mergeable; changes to the files that guard quality need his review by name; and a rewrite of `main` or a merge that bypassed the checks produces a visible record within minutes.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - A skipped hook shows up as a red check (Priority: P1)

An agent commits with `--no-verify`, or pushes a branch from a machine where the hooks never installed, and the change breaks a gate (formatting, types, tests, coverage, spec check, contract drift, layout, accessibility). CI re-runs the gate and fails the pull request.

**Why this priority**: This is the reason CI exists. Without it every hook rule rests on agent behaviour alone.

**Independent Test**: Push a branch with a deliberately broken change (for example a failing test and an unformatted file) committed with `--no-verify`. The pull request's checks go red, naming each failed gate with its reproduce and fix instructions.

**Acceptance Scenarios**:

1. **Given** a pull request that changes only workers files, **When** CI runs, **Then** the worker gates run, the frontend gates are reported as skipped for "no change in scope", and the summary check passes only if every gate that ran passed.
2. **Given** a pull request with a commit made with `--no-verify` that breaks a pre-commit gate, **When** CI runs, **Then** that gate fails the pull request, with the same four-part failure message the hook prints (reproduce, fix, do not, ask Chris).
3. **Given** a pull request that changes `tooling/**`, `lefthook.yml`, `.github/**` or a lockfile, **When** CI runs, **Then** every gate runs, because the tooling scope means "everything".
4. **Given** a change to `tooling/scopes.yaml` that adds a path to a scope, **When** CI runs, **Then** CI's scoping picks up the new path from the same file without editing the workflow.
5. **Given** `lefthook.yml` edited by hand so it differs from what `scopes.yaml` and the template generate, **When** CI runs, **Then** the drift check fails.

---

### User Story 2 - One check tells Chris whether to merge (Priority: P1)

Chris opens a pull request and looks at a single check, "CI summary". It is green only when every gate that applies passed, and it is green (not "skipped") when a scope had no changes.

**Why this priority**: Chris merges every pull request by hand. A clear single signal is what stands in for branch protection.

**Independent Test**: Open one pull request that touches only specs, and one that touches everything. In both, the summary check reports a clear pass or fail and lists what ran and what was skipped.

**Acceptance Scenarios**:

1. **Given** any pull request, **When** all CI jobs finish, **Then** exactly one check named "CI summary" reports the overall result.
2. **Given** a scoped job that was skipped because its scope had no changes, **When** the summary runs, **Then** the skip counts as a pass and the summary says which scopes were skipped and why.
3. **Given** a gate that crashed or was cancelled (not merely failed), **When** the summary runs, **Then** the summary fails; a crashed gate is never a pass.
4. **Given** a failed run, **When** Chris opens the summary, **Then** it links each failed gate's log and its reproduce command.

---

### User Story 3 - Protected files need Chris's review (Priority: P2)

Changes to the files that define how strict the gates are (coverage floors, the Snug baseline, `scopes.yaml`, the CI workflows, the hook template and `CODEOWNERS` itself) name Chris as the required owner.

**Why this priority**: The constitution forbids lowering floors or editing baselines to get green. Ownership makes such edits conspicuous on the pull request.

**Independent Test**: Open a pull request that edits `tooling/coverage-floors.json`. GitHub lists Chris as the code owner whose review is requested.

**Acceptance Scenarios**:

1. **Given** a pull request that edits any protected file, **When** it is opened, **Then** Chris is requested as a code owner for those files.
2. **Given** a pull request that lowers a coverage floor, **When** CI runs, **Then** a check fails and states that floors only rise unless Chris explicitly approves (the existing floor ratchet decides, not CODEOWNERS alone).
3. **Given** the CODEOWNERS file itself, **When** it is edited, **Then** it also names Chris as owner.

---

### User Story 4 - A rewrite of main is noticed (Priority: P2)

GitHub Free cannot block a force-push to `main`. A workflow on every push to `main` checks that the new tip is a descendant of the old one and that every new commit belongs to a merged pull request. When either is false, the workflow fails and opens an issue that Chris sees.

**Why this priority**: Pre-push hooks already refuse non-fast-forward pushes, but a skipped hook leaves nothing. This is the only detection available.

**Independent Test**: In a scratch repository with the same workflow, force-push a rewritten `main`, and push a commit directly to `main`. Each produces a failed run and an issue.

**Acceptance Scenarios**:

1. **Given** a push to `main` whose previous tip is not an ancestor of the new tip, **When** the workflow runs, **Then** it fails and opens an issue naming the old and new tips and the pusher.
2. **Given** a push to `main` containing a commit that is not part of any merged pull request, **When** the workflow runs, **Then** it fails and opens an issue listing the commit.
3. **Given** a normal merge of a pull request, **When** the workflow runs, **Then** it passes and opens no issue.
4. **Given** the single allowed exception, the phase 0 bootstrap commit, **When** history is checked, **Then** that commit is recognised by its fixed hash and does not raise an issue.

---

### User Story 5 - Every merge leaves an audit record, and a merge without green checks is flagged (Priority: P2)

Agents and Chris both act as the GitHub user `cmhac` (pull requests from threads are authored by `cmhac`), so the "merged by" field cannot show who merged. Instead, every merged pull request gets an audit comment recording what was true at the moment of merge, and a merge that happened while "CI summary" was not green is flagged as an issue.

**Why this priority**: The constitution says agents never merge. The one check the plan proposed cannot work, so the rule needs the best signal that can.

**Independent Test**: Merge a test pull request with a green summary, then one with a red summary. The first gets an audit comment only; the second also gets an issue.

**Acceptance Scenarios**:

1. **Given** a pull request that merges, **When** the audit workflow runs, **Then** it comments with: who GitHub says merged it, merge time, merge method, the head commit, the result of "CI summary" at that commit, whether an approving review existed, and the question "Did you merge this yourself?".
2. **Given** a pull request that merged while "CI summary" was failing, pending or absent for its head commit, **When** the audit runs, **Then** it opens an issue assigned to Chris and marks the comment as a violation.
3. **Given** a pull request merged with auto-merge enabled, **When** the audit runs, **Then** the comment says auto-merge was used and flags it, because the constitution forbids enabling it.
4. **Given** a pull request merged less than a configurable short time after its last push (default 2 minutes), **When** the audit runs, **Then** the comment flags "merged very soon after the last push", a pattern of an agent merging its own work rather than a person reviewing.
5. **Given** several merged pull requests, **When** Chris wants to review them, **Then** one issue label lets him list every unconfirmed audit in one view.

---

### User Story 6 - Reviewers can read the evidence (Priority: P3)

When a gate fails or a UI change needs review, the reports are attached to the run: Snug layout reports, Playwright traces and screenshots, coverage summaries.

**Why this priority**: Failures that need a trace or screenshot are unreadable without them, but nothing blocks on this.

**Independent Test**: Run CI on a frontend change with a deliberately failing UI test. The run offers the Snug report, Playwright trace and screenshots for download.

**Acceptance Scenarios**:

1. **Given** a failed or passed frontend run, **When** it finishes, **Then** Snug reports, Playwright traces and screenshots are attached for a limited retention period.
2. **Given** a repeat run on the same lockfile, **When** it starts, **Then** package stores, Python environments, Turborepo output and browsers are restored from cache, so the run is faster than a cold one.
3. **Given** a frontend pull request with no current UI recording or visual QA report, **When** CI runs, **Then** the recording check and the visual QA report check fail with the same messages as the hooks.

---

### Edge Cases

- A pull request from a branch that is behind `main`: CI runs on the merge result of the pull request, so a break that only appears after merging is caught before Chris merges.
- A pull request that changes only Markdown outside every scope: the summary still reports green and lists "no scoped changes".
- The scopes file is malformed or a glob matches nothing: CI fails loudly instead of silently running nothing.
- A gate that is flaky or slow: CI never retries a failed gate automatically; a failure is fixed, not re-run until green (constitution principle VI and X).
- A push by a person from a fork: not expected for a private single-owner repository; CI does not run with secrets on forks.
- The workflow itself is changed in a pull request: the changed workflow runs from the pull request branch, and the change needs Chris's review through CODEOWNERS before merge.
- A secret would be needed by a check: none is allowed; CI runs without repository secrets (constitution principle IX).
- GitHub Actions minutes run low on the Free plan: the summary notes skipped gates, and unneeded jobs are skipped by scope rather than run and discarded.

## Requirements *(mandatory)*

### Functional Requirements

**Scoped gates**

- **FR-001**: CI MUST run on every pull request to `main` and on every push to `main`.
- **FR-002**: CI MUST decide which jobs run by reading `tooling/scopes.yaml` directly, with no second list of paths in the workflow.
- **FR-003**: Every gate the Lefthook pre-commit and pre-push jobs run MUST also run in CI for its scope, using the same commands and pinned tool versions, so a skipped hook produces a red check. Only the checks that need a human or a local device (posting recordings from a local machine) are exempt, and each exemption MUST be listed in the spec's plan.
- **FR-004**: A change in the tooling scope (tooling files, `lefthook.yml`, workflows, lockfiles) MUST run every gate.
- **FR-005**: CI MUST check that `lefthook.yml` matches what the template and `scopes.yaml` generate, and fail on drift.
- **FR-006**: Each failed gate MUST print the same four-part message the hook prints (how to reproduce, how to fix, what not to do, stop and ask Chris).
- **FR-007**: CI MUST never retry a failed gate automatically, skip a gate on a label or comment, or allow a failure to continue.

**Summary check**

- **FR-008**: Exactly one job named "CI summary" MUST report the overall result and be the only check Chris needs to read; it passes only if every job that ran succeeded and every skipped job was skipped for "no change in scope".
- **FR-009**: A cancelled, timed-out or crashed job MUST make the summary fail.
- **FR-010**: The summary MUST list which scopes ran, which were skipped, and for each failure link to the log with its reproduce command.

**Reviews and ownership**

- **FR-011**: A CODEOWNERS file MUST name Chris as owner of: `tooling/coverage-floors.json`, `tooling/snug/baseline.yaml`, `tooling/scopes.yaml`, `tooling/lefthook.template.yml`, `lefthook.yml`, `.github/**`, `CODEOWNERS`, `.specify/memory/constitution.md` and `CLAUDE.md`.
- **FR-012**: CI MUST fail a pull request that lowers any coverage floor, with a message that only Chris can approve an exception.
- **FR-013**: CI MUST fail a pull request that edits the Snug baseline unless the pull request description records Chris's approval in a fixed form checked by the workflow.

**Evidence**

- **FR-014**: CI MUST attach Snug reports, Playwright traces and screenshots, and coverage summaries to the run, kept for a limited period.
- **FR-015**: CI MUST cache dependency stores, Python environments, Turborepo output and browsers, keyed on the lockfiles, so repeat runs are faster than cold ones.
- **FR-016**: For frontend changes CI MUST run the UI recording check and the visual QA report check, with the same pass rules as the hooks, except that the recording evidence is a pull request comment linking a claude.ai artifact (policy change, Dec 8, 2026) instead of the local recording manifest.

**Detect-only checks (GitHub Free limits)**

- **FR-017**: A workflow on pushes to `main` MUST fail and open an issue when the previous tip is not an ancestor of the new tip.
- **FR-018**: The same workflow MUST fail and open an issue when a pushed commit is not part of a merged pull request, except the recorded phase 0 bootstrap commit.
- **FR-019**: A workflow on closed pull requests MUST, for every merged pull request, post an audit comment with: who GitHub says merged it, merge method, merge time, head commit, the "CI summary" result for that commit, whether auto-merge was used, whether an approving review existed, and how long after the last push the merge happened.
- **FR-020**: The audit MUST open an issue assigned to Chris when the merged head commit had no passing "CI summary", when auto-merge was used, or when the merge came within the configured time of the last push.
- **FR-021**: The audit MUST NOT claim to know who merged. It MUST state that GitHub reports every action by agents and by Chris as `cmhac`, and ask Chris to confirm each merge.
- **FR-022**: Issues opened by these workflows MUST carry labels that let Chris list unconfirmed merges and main-integrity alerts separately, and MUST NOT be closed by any workflow or agent.

**Safety and scope**

- **FR-023**: CI MUST NOT use repository secrets, and no workflow may print a secret or write one to an artifact.
- **FR-024**: Workflows MUST request the smallest token permissions they need; only the audit and main-integrity workflows may write comments or issues.
- **FR-025**: Third-party actions MUST be pinned to full commit hashes, with the human-readable version in a comment.
- **FR-026**: Native CI jobs (Android, Electron, iOS) are out of scope until the phase 3 native-shells feature; this feature MUST leave a clearly marked place for them without creating them.
- **FR-027**: Every check this feature adds MUST be proven by a test that feeds it a deliberately broken change and shows it is rejected, in the same style as `pnpm gate selftest`; the logic MUST live in the tooling package (with the repository's 90% floor and 100% changed-line coverage), with the workflow files only calling it.

### Key Entities

- **Scope**: A named group of paths from `tooling/scopes.yaml` that decides which gates run.
- **Gate**: One check (formatting, types, tests, coverage, drift, spec check, layout, accessibility, recording, QA report) that runs in both hooks and CI.
- **CI summary**: The single aggregate result of one pull request's checks.
- **Audit record**: The comment (and optional issue) written for each merged pull request.
- **Main-integrity alert**: An issue opened when `main` was rewritten or received a commit outside a merged pull request.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: In a trial with the nine broken-change cases that `pnpm gate selftest` already covers, plus a `--no-verify` commit and a hand-edited `lefthook.yml`, every case produces a failed "CI summary" on the pull request.
- **SC-002**: A pull request that touches only specs finishes its checks in under 5 minutes; a pull request that touches every scope finishes in under 15 minutes (cold cache), and under 10 minutes with a warm cache.
- **SC-003**: Chris needs to read one check to know whether a pull request is green: 100% of pull requests show exactly one "CI summary".
- **SC-004**: A rewrite of `main`, or a commit pushed to `main` without a pull request, produces an issue within 5 minutes in 100% of trial cases.
- **SC-005**: 100% of merged pull requests receive an audit comment within 5 minutes of merge; 100% of merges with a failing or missing "CI summary" also open an issue.
- **SC-006**: No pull request can change a coverage floor downward, a layout baseline, a workflow or `scopes.yaml` without Chris appearing as a requested code owner (checked on a test pull request for each file).
- **SC-007**: The phase 0 gate condition holds: a deliberately broken change is stopped by both the hooks (spec 001) and CI (this feature).

## Assumptions

- The repository stays private on the GitHub Free plan for now; branch protection, rulesets and required reviews are unavailable, so "required check" means "the check Chris looks at before merging". If Chris upgrades, the same summary check becomes a true required check with no rework.
- Agents open pull requests under Chris's own GitHub identity (`cmhac`); this was observed on the pull requests from earlier threads. Agents are assumed to merge under the same identity if they ever did; that has not been tested, and the audit works whichever token a thread uses.
- CI runs on GitHub-hosted Linux runners within the free Actions allowance; no macOS or self-hosted runner is used here.
- The Playwright and Snug browser checks run in CI on a Chromium installed there; locally they use the cloud thread's browser as described in `CLAUDE.md`.
- Posting UI recordings to a pull request is done by Chris from his own machine (threads cannot post video); CI only checks that a current recording manifest exists, as the pre-push hook does.
- The recording check in CI cannot read pull request comment videos created by a human; the manifest in the repository is the evidence, as in spec 001.
- The phase 0 bootstrap commit is the only commit allowed on `main` without a pull request.
- Specs 003 to 005 run in parallel; this feature edits only `.github/`, `CODEOWNERS`, and the tooling files its gates need, and requests contract or hook changes through the coordinator.

## Decisions for Chris

These need a decision before planning. Each has a recommended default that the spec above already assumes.

1. **Agent merges (recommended: audit now, separate agent identity next).** The plan's `merged_by` check cannot work while agents act as `cmhac`. The audit in User Story 5 is the honest substitute: it records and flags, but it cannot prove who merged, and a determined agent could still merge a green pull request. The real fix is a second GitHub account for agents (free): invite it to the repository with write access and give cloud threads its token instead of yours. Then `merged_by` is a reliable test and the audit can fail on any merge by the agent account. Options: (a) audit only; (b) audit now, and Chris creates the agent account and wires its token, after which the audit adds a hard `merged_by` check; (c) upgrade the plan for real branch protection. Chris's answer (Dec 8): build the audit now and decide on the agent account later. The audit is therefore the only agent-merge control in this feature; the hard `merged_by` check is out of scope until he decides.
2. **Merge-too-soon window (recommended: 2 minutes).** The audit flags a merge within this time of the last push. Too short and it misses fast agent merges; too long and it flags Chris's quick merges of trivial changes. Chris can pick another value in the plan.
3. **Issue noise.** The audit opens an issue only for violations and puts routine audits in a comment on the pull request. Chris can choose "an issue for every merge" if he wants a single inbox.
