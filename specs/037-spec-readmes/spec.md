# Feature Specification: Plain-English README in every spec folder

**Feature Branch**: `037-spec-readmes`

**Created**: 2026-12-11

**Status**: Approved (coordinator, Dec 11, 2026)

**UI impact**: none

**Input**: User description: "I want to tweak and customize the spec kit instructions a bit so there is a new file created when speckit-specify is run. I want it to create a file called README.md in each spec folder with a plain-english description written for an audience that is new to the codebase and has no idea what is going on. someone should be able to open each readme and quickly get a sense of what the spec does." (Chris, Dec 11, 2026), and "yes when we fix issue 67 it should backfill readmes" (Chris, Dec 11, 2026). Tracking issue: cmhac/news-reader#67.

## Clarifications

### Session 2026-12-11

- Q: Which spec folders must have a README for the spec check to pass? → A: Only the spec folders the branch changes, same as the check's other rules (coordinator, Dec 11).
- Q: How strict should the README check be? → A: The file exists, is not empty, has no unfilled template placeholders, and has the guide's fixed headings (summary, problem, what changes, where it fits, status, links) (coordinator, Dec 11).
- Q: Who is the README written for? → A: A technically curious newcomer who doesn't know this project; naming tools such as GitHub or Gmail is fine, project jargon is not (coordinator, Dec 11).

## Background

Each feature of the app lives in a numbered folder under `specs/` (for example `specs/023-client-feed/`). Today those folders hold the formal specification, the plan, the task list and other working files. They are written for the agents and reviewers who build the feature, so they use project vocabulary (requirements numbered FR-001, success criteria, contract versions, gates) and assume the reader already knows the app. Someone opening the folder for the first time cannot quickly tell what the feature is for. There are 33 such folders on `main` today, and at least three more (034 to 036) are being written in parallel.

Some folders already have a `design/README.md`, which describes the mockups. That file stays as it is; the new file sits one level up, at the folder root.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - A newcomer understands any spec folder in a minute (Priority: P1)

Someone new to the project (a collaborator, a future maintainer, or Chris months from now) opens any folder under `specs/` on GitHub or in an editor. GitHub shows the folder's `README.md` under the file list. In plain English it tells them what problem the feature solves, what it changes for people using the app or for the system behind it, and where it fits in the app, without project jargon.

**Why this priority**: This is the outcome Chris asked for, and the backfill makes it true for the 33 existing folders on the day this merges.

**Independent Test**: Open five spec folders chosen at random on GitHub; each shows a README that a reader with no project context can summarise correctly in one sentence after reading for under a minute.

**Acceptance Scenarios**:

1. **Given** the feature has merged, **When** a reader opens any folder `specs/NNN-slug/` that exists on `main`, **Then** it contains a `README.md` at the folder root.
2. **Given** a README, **When** a reader with no knowledge of the project reads it, **Then** it explains what the feature does and why, in everyday language, and any technical term it can't avoid is explained in the same sentence.
3. **Given** a feature that was later changed or replaced by another (for example the in-app article view of spec 029, replaced by spec 033), **When** a reader opens its README, **Then** the README says so and names the folder that replaced or changed it.

---

### User Story 2 - Every new spec gets a README automatically (Priority: P1)

When an agent runs the spec-writing step for a new feature, the README is written in the same step, next to the specification, from the same feature description. Nobody has to remember to add it.

**Why this priority**: Without this, the backfill goes stale with the next feature.

**Independent Test**: Run the spec-writing step for a throwaway feature description; the new folder contains `spec.md` and `README.md`, and the README follows the README guide.

**Acceptance Scenarios**:

1. **Given** an agent runs the spec-writing step, **When** it finishes, **Then** the new spec folder contains a `README.md` written to the README guide.
2. **Given** the project's spec tooling is later upgraded to a new upstream version, **When** the upgrade regenerates the stock instructions, **Then** the README step still happens, because it lives in project-owned files that the upgrade does not overwrite.

---

### User Story 3 - READMEs stay current as a spec changes (Priority: P2)

When a later step changes what a feature does (answering clarification questions, writing the plan, or an approved change to the spec), the README is updated in the same change so it never describes a feature that no longer exists.

**Why this priority**: A stale README is worse than none for a newcomer, but scope changes after the first draft are less frequent than new specs.

**Independent Test**: Answer a clarification question that narrows a feature's scope; the README in the same commit reflects the narrower scope.

**Acceptance Scenarios**:

1. **Given** a clarification answer or plan changes the feature's scope, **When** that step finishes, **Then** the README is reviewed and updated if its description no longer matches.

---

### User Story 4 - A missing README is caught before merge (Priority: P2)

If a pull request adds or changes a spec folder that has no README, the existing spec check fails with a message that says which folder is missing one and how to write it.

**Why this priority**: The automatic step can be skipped by mistake; the check makes the rule hold the same way in git hooks and in CI.

**Independent Test**: On a test branch, remove one spec folder's README and run the spec check; it fails and names the folder. Restore it; it passes.

**Acceptance Scenarios**:

1. **Given** a branch that changes `specs/NNN-slug/` and that folder has no `README.md`, **When** the spec check runs (pre-commit, or CI), **Then** it fails, names the folder, and points to the README guide.
2. **Given** a README that is empty, still contains unfilled template placeholders, or is missing one of the guide's fixed headings, **When** the spec check runs, **Then** it fails the same way.

---

### Edge Cases

- A spec folder that was replaced or retired (for example 029, replaced by 033): its README still exists, describes what it was, and points to the replacement.
- Two folders share a number (if any do on `main` when this merges): each gets its own README.
- Spec folders added to `main` by parallel threads before this merges (034 and later): this feature merges `main` in before finishing and backfills those too.
- Spec folders created by parallel threads after this merges but branched before it: their pull requests start failing the spec check once they merge `main` in, and the failure message tells them how to add the README.
- `specs/NNN/design/README.md` (mockup index) is unaffected and is not counted as the folder README.
- A README must not contain secrets, keys or private personal details, same as every other file in the repo.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The spec-writing step MUST create `specs/NNN-slug/README.md` alongside `spec.md` for every new feature.
- **FR-002**: The project MUST include a README guide (template) that defines what a README contains: a one-line summary, what problem it solves, what changes for people using the app or for the system, where it fits in the app (which part, what it builds on, what later work builds on it), its current status, and links to the spec and related folders.
- **FR-003**: READMEs MUST be written for a reader new to the codebase: plain English, short (readable in about a minute), no requirement numbers or Spec Kit vocabulary, and any unavoidable technical term explained where it is used.
- **FR-004**: The README step MUST live in project-owned files (a project template and a project-owned hook or extension registered for after the spec-writing step), not only as an edit to the stock, upstream-generated spec-writing instructions, so that upgrading the spec tooling does not remove it.
- **FR-005**: Steps that can change a feature's scope after the first draft (clarification, planning) MUST prompt the agent to review the README and update it when it no longer matches.
- **FR-006**: This feature MUST write a README for every spec folder on `main` when it merges: 001 to 033, plus any folder added by other features before this one merges, plus its own (037).
- **FR-007**: Backfilled READMEs MUST be accurate to what actually shipped, drawing on each folder's spec, plan and later folders that changed it, and MUST say when a feature was replaced or superseded and by which folder.
- **FR-008**: The spec check MUST fail when a spec folder changed on the branch has no root `README.md`, or when the README is empty, still holds template placeholders, or is missing any of the guide's fixed headings (summary, problem, what changes, where it fits, status, links); folders the branch does not change are not checked; and its failure message MUST name the folder and point to the README guide, in the same style as the check's existing failures.
- **FR-009**: The broken-change self-test MUST include a case proving the spec check rejects a spec folder without a README.
- **FR-010**: The agent instructions (`CLAUDE.md`) and the tooling documentation MUST mention the README and where its guide lives.
- **FR-012**: The spec check's rule that a branch changes only its own spec folder MUST NOT count another folder's root `README.md`, so this feature can backfill every folder and a later feature can update the README of a feature it replaces (found during implementation, Dec 11).
- **FR-011**: Existing mockup indexes (`specs/NNN/design/README.md`) MUST NOT be changed or moved by this feature.

### Key Entities

- **Spec README**: A short plain-English file at the root of each spec folder: summary, problem, what changes, where it fits, status, links.
- **README guide**: The project-owned template that every README follows and that the spec-writing step fills in.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: When this merges, 100% of spec folders on `main` have a root README.
- **SC-002**: A reader new to the project can state what a spec does after reading its README for under one minute (each README is under about 300 words).
- **SC-003**: The next three features specified after this merges get a README without anyone asking for it.
- **SC-004**: Upgrading the spec tooling to a newer version, followed by the documented re-apply steps (if any), keeps the README step working with no hand edits to upstream-generated files.
- **SC-005**: A spec folder without a README fails the spec check locally and in CI, every time.

## Assumptions

- "Plain English" targets a technically curious reader who doesn't know this project, not a non-technical general audience; naming a tool such as GitHub or Gmail is fine (confirmed in clarification).
- Backfilled READMEs are written by the agent from each folder's existing files and the repo's history; Chris reviews them in the pull request rather than approving each one separately.
- The spec check enforces the README only for spec folders changed on a branch (confirmed in clarification), so unrelated pull requests are not blocked; after the backfill every folder on `main` already has one.
- Status in a README is a short phrase (for example "Shipped Dec 10, 2026" or "Replaced by 033") and is updated when a later feature changes it only if that later feature touches the folder; it is not kept current automatically.
- The spec tooling (Spec Kit 1.4.8) supports project template overrides and extension hooks after the spec-writing step; the plan confirms the exact mechanism.
