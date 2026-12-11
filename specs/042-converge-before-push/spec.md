# Feature Specification: Run converge before pushing

**Feature Branch**: `042-converge-before-push`

**Created**: 2026-12-11

**Status**: Approved (coordinator, Dec 11, 2026)

**UI impact**: none

**Input**: User description: "I noticed the agents are pushing and watching CI before converging. is that order recorded somewhere? convergence should run before we push, so we don't waste unnecessary extra time and money on CI" (Chris, Dec 11, 2026). Coordinator scope: change the documented workflow so Spec Kit converge and any final bookkeeping (tasks.md ticks, spec README status) run before the push, so the push that CI checks is final and no bookkeeping-only commits retrigger CI.

## Background

The project's written workflow tells agents to push their branch, watch the pull request's checks until they pass, and only then run the convergence step (the check that compares the code with the spec, plan and tasks and adds any missing work as new tasks). The order is written in three places:

- the constitution's Development Workflow, step 5: "The thread watches CI until green, then runs converge";
- the agent guide (`CLAUDE.md`), Workflow steps 4 and 5: push and watch checks, then converge;
- many feature task lists that copied that order into a final task, for example "Push, watch CI until CI summary passes, then converge" (specs 026, 028, 034, 035) and "Convergence runs after CI is green on the full branch" (spec 007).

Because convergence almost always finds something (a missing test, an unticked task, a README status line), every feature runs the full set of checks at least twice: once on the pre-convergence push and again for each convergence or bookkeeping commit. Each run costs minutes of waiting and paid CI time, and native builds make some runs expensive.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - The pushed branch is already converged (Priority: P1)

An agent finishing a feature implements the tasks, runs convergence, implements every convergence task, ticks the task list and updates the spec README's status, refreshes any visual QA report and recording, and only then pushes. The checks run once on a head that is meant to be final.

**Why this priority**: This is the change Chris asked for; it removes at least one full CI run per feature.

**Independent Test**: Read the workflow in the constitution, `CLAUDE.md` and the watch-ci skill; each places convergence and the final bookkeeping before the push that CI checks, and none tells an agent to converge after CI passes.

**Acceptance Scenarios**:

1. **Given** an agent follows the written workflow, **When** it reaches the end of implementation, **Then** the next steps it reads are: converge, implement convergence tasks until converged, finish bookkeeping, then push and watch checks.
2. **Given** an agent reads the constitution, **When** it reaches the Development Workflow, **Then** the step that mentions convergence says it happens before the final push, and the constitution's version and amendment date are updated.
3. **Given** an agent generates a task list for a new feature, **When** it writes the closing tasks, **Then** the guidance it follows puts converge and bookkeeping before the push task.

---

### User Story 2 - No bookkeeping-only pushes (Priority: P1)

After the final push, the agent does not push a commit that only ticks tasks, updates a README status line, or records other bookkeeping. Bookkeeping that is still owed goes into the same commit as the next real fix, or waits until there is one.

**Why this priority**: A bookkeeping-only commit retriggers every check for no change in behaviour, which is the waste Chris wants gone.

**Independent Test**: The watch-ci skill and `CLAUDE.md` both say not to push bookkeeping-only commits and say what to do instead.

**Acceptance Scenarios**:

1. **Given** checks pass on the final head and a task box is still unticked, **When** the agent reads the guidance, **Then** it is told to leave it for the next real commit or, if there is none, to say so in its reply instead of pushing.
2. **Given** a check fails after the final push, **When** the agent fixes it, **Then** it pushes the fix (with any owed bookkeeping in the same commit) and watches the checks again.

---

### User Story 3 - The reminder after a push agrees with the new order (Priority: P3)

The message an agent sees after a push (from the pre-push hook) and the watch-ci skill's own steps agree with the new order, so nothing nudges an agent back to converging after checks pass.

**Why this priority**: The existing reminder does not mention convergence, so this is a consistency check rather than a behaviour change.

**Independent Test**: Read the post-push message and the watch-ci skill; neither tells the agent to converge after checks pass, and the skill says convergence should already be done.

**Acceptance Scenarios**:

1. **Given** an agent pushes, **When** the pre-push hook finishes, **Then** its message does not contradict the converge-before-push order.

### Edge Cases

- **Spec approval push**: the spec-only draft pull request still needs a push so Chris (or the coordinator) can approve the spec. That push is allowed; it is before any code exists, so there is nothing to converge.
- **Earlier pushes during long work**: an agent may still push work in progress when it needs CI to try something only CI can run (for example a native build), and says why in its reply. The default is one push after convergence.
- **Checks fail after the final push**: fixes are pushed as usual; convergence is not re-run unless the fix changes what the feature does.
- **Recordings and visual QA**: the visual QA report and the recording are made for the final head before the push; the recording link comment still follows the push, because it needs the pull request.
- **Features already in progress**: task lists of features already open keep their wording; their threads follow the new order from the next push. Merged features' task lists are history and are not edited.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The constitution's Development Workflow MUST say that convergence, every convergence task and the final bookkeeping happen before the push that CI checks, and MUST NOT say convergence follows a green CI run. The constitution's version MUST be raised and its amendment date set.
- **FR-002**: `CLAUDE.md`'s Workflow section MUST list the steps in the new order: implement, converge until converged, bookkeeping, push, watch checks and fix failures, mark ready.
- **FR-003**: The guidance MUST define "final bookkeeping" as at least: ticking completed tasks in the task list, updating the spec README's status, refreshing the visual QA report and the recording for frontend changes, and any project memory notes the thread keeps.
- **FR-004**: The watch-ci skill MUST say that convergence and bookkeeping are done before the push it watches, and MUST tell agents not to push bookkeeping-only commits, with what to do instead.
- **FR-005**: The project-owned guidance that agents read when generating or running task lists MUST place the converge and bookkeeping tasks before the push task, so new task lists stop copying the old order. Upstream Spec Kit files that a Spec Kit upgrade would overwrite MUST NOT be the only place this rule lives.
- **FR-006**: The post-push message printed by the pre-push hook MUST NOT contradict the new order.
- **FR-007**: The spec-approval push of a spec-only draft pull request MUST remain allowed and documented as the one expected early push.
- **FR-008**: The change MUST NOT weaken any existing check, hook, test, coverage floor or merge rule.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: After this merges, a search of the constitution, `CLAUDE.md` and the project's skills finds no instruction to converge after CI passes (zero matches).
- **SC-002**: A feature built under the new order reaches a green final head with one implementation push in the normal case, down from at least two today.
- **SC-003**: This feature's own pull request follows the new order: after the spec-approval push, the plan, tasks, implementation, convergence and bookkeeping go up in a single push.

## Assumptions

- The plan, tasks and analysis files no longer need their own push, since Chris approves only the spec; they go up with the implementation in the final push.
- Merged features' task lists are history and stay as they are; this feature does not rewrite them.
- Open features' task lists (for example spec 040) belong to their own threads; the coordinator tells those threads about the new order instead of this feature editing their files.
- No app code, data contract or user-facing screen changes.
