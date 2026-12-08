# Feature Specification: Recordings as artifacts

**Feature Branch**: `006-recordings-as-artifacts`

**Created**: 2026-12-08

**Status**: Draft

**UI impact**: none

**Input**: User description: "UI pull request recordings are published as Claude artifacts (an index.html page plus the MP4 clip, via publish_files) and the artifact link is posted as a PR comment through the GitHub REST API, replacing uploaded video and gh pr comment --attach. Amend constitution principle VII, CLAUDE.md, the visual-qa skill, `pnpm record:ui`, and the local pre-push recording-check/manifest; build on the existing CI-only `recording-link` gate from spec 002 rather than duplicating it."

## Overview

Every UI pull request needs a recording so Chris can see the change without running code. Today the rules say Chris uploads the clips by hand, because threads cannot attach video to a pull request (GitHub only allows that through a route the cloud sandbox blocks). Phase 0 experiments (spec 005) proved a better route: a thread publishes the clips as a Claude artifact (a small page that plays them) and comments the artifact link on the pull request. Chris decided on Dec 7 to adopt it.

This feature makes that route the only documented one and makes every check agree with it. Spec 002 already added the CI-only gate `recording-link`, which passes when a pull request comment links to a claude.ai artifact. This feature builds on it and does not replace it. It owns the rest: the constitution wording, `CLAUDE.md`, the `visual-qa` skill, what `pnpm record:ui` produces and prints, and the local pre-push recording check with its manifest.

## Clarifications

### Session 2026-12-08

- Q: Should the pre-push check demand the artifact link, or only a current recording? → A: Current recording only (recommended default, pending Chris's confirmation on the decision card). A pull request comment cannot exist before the first push, so pre-push requires a recording of the latest frontend commit, and CI and the "mark ready" step require the link.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - A thread hands Chris a watchable recording (Priority: P1)

After its last frontend commit, a thread runs `pnpm record:ui`, publishes the result as one artifact, comments the artifact link on the pull request, and tells Chris. Chris opens the link, plays the clips for each changed screen, mode and width, and reviews without checking out the branch.

**Why this priority**: This is the whole point. Without it every UI pull request waits on Chris to upload video by hand.

**Independent Test**: On a branch with a frontend change, follow the documented steps start to finish from a cloud thread. The pull request has a comment with an artifact link, the page plays every clip, and the pre-push and CI recording checks both pass (pre-push after the first push if needed).

**Acceptance Scenarios**:

1. **Given** committed frontend changes, **When** the thread runs `pnpm record:ui`, **Then** it produces one folder holding a page that lists and plays every clip, with each clip labelled by screen, mode and width, plus a note naming the commit the clips show.
2. **Given** that folder, **When** the thread publishes it as an artifact and posts the link as a pull request comment, **Then** the comment contains the link, the commit it covers and nothing that needs a GraphQL call.
3. **Given** the comment is posted, **When** the thread records the link in the local manifest with the documented command, **Then** the pre-push recording check passes without a network call to GitHub.
4. **Given** clips whose total size is over what one artifact page serves comfortably, **When** the thread runs `pnpm record:ui`, **Then** the clips are compressed or trimmed until they fit, and the output says what it did, so the thread never has to split a clip across several uploads.

---

### User Story 2 - A stale or missing recording blocks the push (Priority: P1)

If frontend files changed and there is no recording for the latest frontend commit, the push is stopped locally with a message that says what to do. CI additionally requires the artifact link comment, and a pull request is not marked ready without it.

**Why this priority**: A recording of old code misleads the reviewer. The rule must hold the same way locally and in CI (constitution X).

**Independent Test**: Unit tests for the check cover no manifest, manifest with no clips, manifest older than the latest frontend commit, and a current manifest (with and without a link). A run of the pre-push hook on a scratch branch shows the failure text and the pass.

**Acceptance Scenarios**:

1. **Given** a frontend change and no manifest, **When** the thread pushes, **Then** the pre-push check fails and names the steps: record, publish, comment, record the link (the last three can follow the first push).
2. **Given** a manifest that names a commit older than the latest frontend commit, **When** the thread pushes, **Then** the check fails and says the recording is stale.
3. **Given** a current manifest, with or without an artifact link, **When** the thread pushes, **Then** the check passes.
4. **Given** a frontend change and no pull request comment with an artifact link, **When** CI runs, **Then** the existing `recording-link` gate fails, as it does today; with such a comment it passes even with no local manifest (a fresh clone).
5. **Given** any failure text from either gate, **When** a thread reads it, **Then** it never tells the thread to run `gh pr comment --attach` or to hand clips to Chris.

---

### User Story 3 - The rules and instructions say one thing (Priority: P2)

The constitution, `CLAUDE.md`, the `visual-qa` skill, the tooling README and the spec 002 and 003 text that mention recordings all describe the artifact route, so no thread is told to wait for Chris to upload video.

**Why this priority**: Threads follow `CLAUDE.md` and skills literally. Left alone, the old text sends them down a blocked route.

**Independent Test**: A search of the repository for the old route (`--attach`, "Chris uploads", "hand the clips") finds nothing outside history and this spec. The existing tests that read `CLAUDE.md` and the skills still pass with the new text.

**Acceptance Scenarios**:

1. **Given** constitution principle VII, **When** the amendment merges, **Then** it requires a recording published as an artifact and linked on the pull request, the version moves to 1.1.0 and Last Amended is updated.
2. **Given** the `visual-qa` skill, **When** a thread reaches the recording step, **Then** the step lists the exact commands and tool calls to record, publish, comment and record the link, and says what to do if publishing or commenting fails.
3. **Given** `CLAUDE.md`, **When** a thread reads the Recordings section, **Then** it describes the same flow and says Chris no longer uploads clips.

---

### Edge Cases

- Publishing the artifact fails or is not available in the thread: the thread says so in its reply and leaves the pull request in draft. It never marks the pull request ready without a link.
- The commit changes after the recording (a fix after review): the manifest is stale, the thread records again, publishes a new version of the same artifact or a new one, and posts a new comment. The CI gate accepts any comment with an artifact link, so the old comment stays as history.
- The artifact link is private to Chris's account: the page is only reachable by Chris, which is the reader. The check only looks for a well-formed link and never fetches it.
- A comment from someone else contains an artifact link: CI treats it as evidence, as spec 002 decided. This feature does not tighten that.
- No ffmpeg: `pnpm record:ui` fails with the install hint, as today.
- A thread has no GitHub token for comments: it tells Chris, who can paste the link himself.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: `pnpm record:ui` MUST write one self-contained folder under `.recordings/` that includes a page playing every clip, labelled by screen, mode and width, and naming the commit the clips show.
- **FR-002**: `pnpm record:ui` MUST keep the total size of the folder under a documented limit that one published artifact accepts, by compressing or trimming, and MUST NOT split a clip into numbered upload parts.
- **FR-003**: The manifest MUST record the commit, the clips, and the artifact link once it is known. A documented command MUST add the link to the manifest and MUST reject anything that is not a claude.ai artifact link.
- **FR-004**: The local `recording-check` MUST fail when frontend files changed and the manifest is missing, has no clips, or names a commit older than the latest frontend commit. It MUST pass otherwise, with or without an artifact link, and when no frontend file changed. The artifact link is enforced by `recording-link` in CI and by the rule that a thread never marks a pull request ready without it (FR-010).
- **FR-005**: The `recording-check`, the link command (FR-003) and `recording-link` MUST share one definition of what counts as an artifact link. The existing pattern in `recording-link` is the single source and `recording-check` imports it.
- **FR-006**: Every failure message from `recording-check`, `recording-link` and `record:ui` MUST describe the artifact route (record, publish, comment, record the link) and MUST NOT mention `gh pr comment --attach` or handing clips to Chris.
- **FR-007**: Constitution principle VII MUST be amended to require a recording published as an artifact and linked in a pull request comment, with the version bumped to 1.1.0 and the amendment dated.
- **FR-008**: `CLAUDE.md` (Recordings and Visual QA sections), the `visual-qa` skill, `tooling/README.md` and any other text that describes the old upload route MUST be updated to the artifact route, in the same pull request.
- **FR-009**: The documented steps MUST post the comment through the GitHub REST API (an issue comment) and MUST NOT use any call that needs GraphQL.
- **FR-010**: The documented steps MUST say what a thread does when publishing or commenting is not possible: report it, keep the pull request in draft, and never mark it ready without a link.
- **FR-011**: All new and changed tooling MUST have tests written first, meet the coverage rules (100% of new and changed lines, floors not lowered), and keep `pnpm check:tooling` and the tests that read `CLAUDE.md` and skills green. The mapping between hooks and rules (spec 003) MUST be updated if a rule it lists changes.
- **FR-012**: The feature MUST NOT edit the shared contract, migrations or other features' source, and MUST NOT change what `recording-link` accepts beyond sharing its pattern.

### Key Entities

- **Recording bundle**: The folder `pnpm record:ui` writes. It holds the clips, the page that plays them and the manifest.
- **Manifest**: A local record of which commit the bundle shows, which clips it holds and, after publishing, the artifact link. It is gitignored and never committed.
- **Artifact link**: A claude.ai artifact URL. It is the evidence the CI gate looks for and the link command accepts.
- **Recording comment**: The pull request comment that carries the link and the commit it covers.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A thread goes from a committed UI change to a pull request comment with a working recording link without any help from Chris, in under 10 minutes of its own work.
- **SC-002**: Chris can watch every changed screen, mode and width from one link, with no download and no checkout.
- **SC-003**: A push with a frontend change and a missing or stale recording is blocked locally in 100% of the test cases, and CI agrees with the local result on the same inputs, except that CI also requires the artifact link comment (see Clarifications).
- **SC-004**: A search of the repository finds zero instructions or failure messages that send a thread to `--attach` or tell it to hand clips to Chris.
- **SC-005**: The next UI pull request needs zero manual video uploads.

## Assumptions

- Artifact publishing from a cloud thread works as tested in spec 005 (index.html plus an MP4, played in the viewer). The size limit per file and per publish is taken from the tool's documented limits (32 MiB per file, 64 MiB total) and rechecked during planning.
- Threads can post issue comments with the GitHub REST API, as tested on pull request 7.
- The artifact is private to Chris's account by default and that is acceptable. Sharing it more widely is out of scope.
- Publishing the artifact is a thread action through its artifact tools, not something a repository script can do, so `pnpm record:ui` prepares the folder and the steps document the publish and comment.
- A local session (not a thread) follows the same steps with whatever artifact tool it has, or Chris pastes a link by hand into the manifest command.
- The `recording-link` gate stays CI-only. This feature adds no GitHub network call to the pre-push hook.
- Spec 002's merged text that mentions the old route (FR-016 and its docs) is updated here only where it contradicts the new flow.
