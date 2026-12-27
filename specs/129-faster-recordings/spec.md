# Feature Specification: Faster UI recordings, made once

**Feature Branch**: `129-faster-recordings`

**Created**: 2026-12-27

**Status**: Approved by Chris, Dec 27

**UI impact**: none

**Input**: Chris, Dec 27: "Taking screen recordings is really slowing work down. Agents take 15+ min to do one. We need to make that much faster, and ensure they're only done once and not repetitively unless absolutely needed." After the tests (<https://claude.ai/artifact/367qEQroiyWGZ89acGEbLL>): "Let's let the agents choose either stepped for most changes or real time, but only real time when scrolling or animation is being directly modified."

A **flow** is one scripted walk through a feature. Each flow is filmed as six clips: phone and computer width, each in light, dark and E-reader mode.

## Clarifications

### Session 2026-12-27

- Q: Which kinds of recording should agents make? → A: The agent chooses: stepped for most changes, real time only when scrolling or animation is being directly modified (Chris).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Record a change in seconds (Priority: P1)

An agent that changed a screen names the changed flow and gets six clips in seconds. Chris sees every step of the flow, each held long enough to read.

**Why this priority**: waiting is what slows work. One tested flow takes 3 min 23 s today and 13 s stepped.

**Independent Test**: record one saved flow in a new cloud thread and time it from command to finished clips.

**Acceptance Scenarios**:

1. **Given** a new cloud thread with only the normal install done, **When** the agent records a named flow, **Then** it works with no extra setup.
2. **Given** a named flow, **When** no kind of recording is given, **Then** it is stepped: every step's result is shown and held, without the movement in between.
3. **Given** no flow is named, **When** the agent starts the recorder, **Then** it records nothing, says how to name one, and says how to film the whole app on purpose.

---

### User Story 2 - Real time when movement is the change (Priority: P1)

An agent whose change directly modifies scrolling or an animation chooses real time, so Chris can see the movement itself.

**Why this priority**: a stepped clip can't show a swipe, an animation or a page jump.

**Independent Test**: record the same flow in real time and check that movement between steps is visible.

**Acceptance Scenarios**:

1. **Given** a change that directly modifies scrolling or animation, **When** the agent asks for real time, **Then** the clips are normal video of the flow, all filmed at once.
2. **Given** any other change, **Then** the agent's instructions say to use stepped.
3. **Given** a finished recording, **When** Chris opens its page, **Then** it says whether the clips are stepped or real time.

---

### User Story 3 - Record once (Priority: P1)

A pull request gets one recording, made after the last change to what a screen shows. Another is made only if a screen changes again.

**Why this priority**: 19 of the 24 repeat recordings found showed nothing new.

**Independent Test**: record a flow, then merge main, change a test and change a document; the recording still counts. Change a screen file; it no longer does.

**Acceptance Scenarios**:

1. **Given** a recording, **When** main is merged in or only tests or documents change, **Then** no new recording is asked for.
2. **Given** a recording, **When** a later change alters a screen, **Then** the local check asks for a new one of the affected flow.
3. **Given** frontend files changed but no screen did, **When** the agent says so with a reason in a pull request comment, **Then** that satisfies the check in place of a recording.
4. **Given** a pull request that already has a recording link, **When** this feature reaches main, **Then** its link still passes.

---

### User Story 4 - A broken flow costs seconds, not the whole run (Priority: P2)

When a step can't be done, the recorder gives up on that clip quickly, finishes the others and says what failed.

**Why this priority**: failed runs caused most of the longest recording jobs.

**Independent Test**: record a working flow and one with a step that can't be done.

**Acceptance Scenarios**:

1. **Given** a step whose target never appears, **When** 8 seconds pass, **Then** that clip stops and the rest carry on.
2. **Given** some clips failed, **When** the run ends, **Then** it lists each one with the step that failed, keeps the good clips, and reports failure so an incomplete recording isn't published by mistake.
3. **Given** only the flow script changed, **When** the agent tries again, **Then** no commit is needed first.
4. **Given** the saved flows on main, **When** each is run, **Then** all of them finish.

### Edge Cases

- A flow that waits for something timed (such as the sample Gmail pass) still shows its end state when stepped.
- Uncommitted screen changes are still refused, because the recording names the commit it shows.
- A pull request that both changes screens and has a "no screen changed" comment: the comment is the agent's claim, and Chris sees it on the pull request.
- The recording would be too large for one artifact: clips are compressed harder, as today.
- The machine has fewer processors: fewer clips are filmed at once, so real-time video stays smooth.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The recorder MUST record only the flows or screens it is given, and MUST refuse to start without one unless the whole app is asked for explicitly.
- **FR-002**: The recorder MUST offer stepped (the default) and real time.
- **FR-003**: A stepped clip MUST show the result of every step in order, each held for as long as the flow's script says.
- **FR-004**: Agent instructions MUST say to use real time only when a change directly modifies scrolling or animation, and stepped otherwise. The agent chooses.
- **FR-005**: The recorder MUST film several clips at once in both kinds.
- **FR-006**: The recorder MUST work in a new cloud thread, in a codespace and on a Mac after the normal install, without a hand-made link to a video tool.
- **FR-007**: A step that can't be done MUST end only its own clip, within 8 seconds.
- **FR-008**: After any failure the recorder MUST keep finished clips, name each failed clip and step, and end with a failure result.
- **FR-009**: The recording page MUST say which commit it shows and whether it is stepped or real time.
- **FR-010**: A recording MUST stay current through merges of main and changes to tests, documents and tooling. Only a later change by the branch to a file that can alter a screen makes it out of date.
- **FR-011**: The pull request check MUST accept either a recording link or a comment stating that no screen changed, with a reason. An empty reason MUST NOT pass.
- **FR-012**: Recording links already on open pull requests MUST keep passing.
- **FR-013**: Every saved flow MUST run to the end on the current app. Flows for screens that no longer exist are removed; the rest are repaired.
- **FR-014**: The constitution (principle VII), `CLAUDE.md`, the visual-qa skill and the recorder's printed steps MUST all state the same rule.

### Key Entities

- **Flow**: a named screen address with a list of steps.
- **Recording**: the clips for the named flows, the commit they show, the kind (stepped or real time) and the published link.
- **No-screen-change statement**: a pull request comment with a fixed opening and a reason.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: The flow measured on Dec 27 (203 s before) records in 20 s or less stepped, and 60 s or less in real time, on a cloud thread.
- **SC-002**: A new cloud thread records a saved flow on its first try, with no setup step.
- **SC-003**: All saved flows finish without a failed clip.
- **SC-004**: Merging main or changing only tests, documents or tooling never asks for a new recording.
- **SC-005**: One failing flow adds no more than about 10 s per clip and loses no other clip.

## Assumptions

- Recordings are still published as Claude artifacts and linked in a pull request comment.
- The visual check of every changed screen, its report and the layout checks don't change.
- Nothing automatic judges whether a change modifies scrolling or animation; the agent decides and Chris can ask for the other kind.
- The saved flows are checked once in this feature, not on every pull request, so CI gets no slower. A flow can still go stale later; it then fails in seconds with a clear message.
- The principle VII change makes this constitution version 4.4.0. Chris approves it with this spec.

## Constitution wording to approve

In principle VII, the sentence "Each UI pull request carries a recording of the change for the reviewer: the clips are published as a Claude artifact and the artifact link is posted in a pull request comment through the GitHub REST API. A pull request is never marked ready without that link" becomes:

> Each pull request that changes what a screen shows carries one recording of the changed flows for the reviewer, made after the last screen change: the clips are published as a Claude artifact and the artifact link is posted in a pull request comment through the GitHub REST API. Recordings are stepped, or real time when the change directly modifies scrolling or animation. A new recording is made only when a screen changes again, never for a merge from main or a change to tests, documents or tooling. A pull request that touches frontend files but changes no screen says so, with the reason, in a comment instead. A pull request is never marked ready without that link or statement
