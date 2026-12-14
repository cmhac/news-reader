# Feature Specification: QA report check ignores earlier specs' README edits

**Feature Branch**: `066-qa-report-ignores-readme-edits`

**Created**: 2026-12-14

**Status**: Draft

**UI impact**: none

**Input**: User description: "Fix the qa-report gate so a pull request that also updates another spec folder's root README.md can still find its own feature folder in CI, where .specify/feature.json is absent. Ignore other folders' root README.md changes the same way the spec check does, share the rule between the two gates so they cannot drift, and add a regression test. GitHub issue #96. Tooling-only change, no UI."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - A feature may update an earlier spec's README (Priority: P1)

When a feature replaces or changes an earlier one, the project rules tell the author to update the earlier spec's README status. Today a frontend pull request that does this fails the visual QA report check in CI, because the check cannot tell which spec folder is the feature's own. The author must drop the README edit to get green (as happened on PR 94).

**Why this priority**: It is the whole bug. A documented, required practice currently breaks CI.

**Independent Test**: Run the check against a change set containing the feature's own spec folder files plus another spec folder's root README.md, with no feature file present. It must locate the feature's own folder and not fail.

**Acceptance Scenarios**:

1. **Given** a pull request that changes files in its own spec folder and the root README.md of one earlier spec folder, **When** the QA report check runs in CI, **Then** it uses its own folder and checks that folder's report.
2. **Given** a pull request that changes only its own spec folder, **When** the check runs, **Then** it behaves exactly as before.
3. **Given** a pull request that changes two other spec folders' non-README files, **When** the check runs, **Then** it still fails with the existing "cannot locate the feature folder" message.

---

### User Story 2 - One rule shared by both checks (Priority: P2)

The spec check and the QA report check decide which README edits to ignore. They must use one shared definition so a future change to the rule cannot make them disagree again.

**Why this priority**: It prevents the same bug from returning, but delivers no value alone.

**Independent Test**: Change the shared rule in one place in a test and see both checks follow.

**Acceptance Scenarios**:

1. **Given** the shared definition of "another spec folder's root README", **When** either check filters changed files, **Then** both use that same definition.

### Edge Cases

- A pull request whose own README is the only change in its spec folder (plus an earlier spec's README): both are README-only, so the check cannot tell them apart and keeps the existing failure rather than guessing.
- A README deeper in a spec folder (for example `design/README.md`) is not a root README and still counts as a change to that folder.
- A feature file is present (local runs): it still wins, as before.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: When no feature file exists, the QA report check MUST ignore changes to any spec folder's root README.md when working out which folder is the feature's own.
- **FR-002**: If ignoring those READMEs leaves no spec folder, the check MUST fall back to considering all changed spec folders, so a README-only change still resolves when it is unambiguous.
- **FR-003**: The check MUST still fail with the existing message when zero or more than one spec folder remains.
- **FR-004**: The spec check and the QA report check MUST get "is this another spec folder's root README" from one shared definition.
- **FR-005**: A regression test MUST cover a change set with one feature folder plus another folder's README, and one with two real feature folders.
- **FR-006**: Behaviour of both checks for all other change sets MUST be unchanged.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A frontend pull request that also edits an earlier spec's README passes the QA report check with no workaround.
- **SC-002**: Both checks derive the README rule from one place; changing it there changes both (verified by a test).
- **SC-003**: All existing tooling tests pass unchanged and coverage stays at or above its floor.

## Assumptions

- The tooling-only change has no screens, so no visual QA report or recording is needed.
- "Root README" means `specs/NNN-slug/README.md` exactly, as the spec check already defines it.
- Chris approves this spec; the coordinator has delegated clarify answers.
