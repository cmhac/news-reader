# Feature Specification: Stop Vercel preview deployments

**Feature Branch**: `046-vercel-no-previews`

**Created**: 2026-12-11

**Status**: Approved (coordinator, Dec 11, 2026)

**UI impact**: none

**Input**: User description: "ok yeah turn off previews and generally in this repository we will not use previews. instead, we will use dev as the preview branch once we eventually have a prod environment. but yeah stop building previews." (Chris, Dec 11, 2026, choosing option 1 of the thread "Fix Vercel deploy rate limit": turn off preview deploys for pull request branches and drop "Vercel" from main's required checks.)

## Background

On Dec 11, 2026 the Vercel team that hosts `news-reader-dev` hit the free plan's limit of 100 deployments in 24 hours, and every feature thread stopped pushing for up to a day. In the 24 hours before the block there were 106 deployments: 89 previews of pull request branches, 16 production deployments from merges to `main`, and about one started by hand. 78 of the 89 previews were for commits that changed no frontend files (specs, task lists, READMEs, merges of `main` into a branch). Nobody opens the previews: UI changes are reviewed through recordings published as Claude artifacts.

Previews also caused a second problem. "Vercel" is a required status check on `main`, so a commit that Vercel did not build (PR 75, Dec 11) could not merge until an agent started a deployment by hand, which used up another deployment.

Chris decided the repository does not use preview deployments. Only `main` deploys to `news-reader-dev`. When a prod environment exists (phase 4), dev becomes the place to preview changes before release.

The Vercel project setting that turns off preview deployments for `news-reader-dev` was switched on through the Vercel connector on Dec 11, 2026, before this spec was written, so that work could resume.

## Clarifications

### Session 2026-12-11

- Q: Should the repository also turn off deployments from `main` while the daily limit is blocked? → A: No. Chris turned main deployments off temporarily through a project setting (Ignored Build Step, Dec 11) and will turn them back on Dec 12 around 4:30 PM ET; the repository keeps `main` deploying (answered by Chris and the coordinator, Dec 11).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Pushing a branch never deploys (Priority: P1)

An agent pushes commits to a feature branch. No Vercel deployment is created, so pushes no longer count against the daily limit, however many commits a feature needs.

**Why this priority**: This removes the cause of the block (about 85% of the day's deployments).

**Independent Test**: The repository's record of the dev project's settings says preview deployments are off and `main` is the production branch; after a push to a feature branch, Vercel lists no new deployment for that branch (verified Dec 11 on this feature's own first push).

**Acceptance Scenarios**:

1. **Given** a pull request branch, **When** an agent pushes a commit, **Then** no Vercel deployment is created for it.
2. **Given** a pull request merges to `main`, **When** the merge commit lands, **Then** `news-reader-dev` deploys it as before.
3. **Given** someone later edits the recorded dev settings so previews are on or the production branch is not `main`, or edits the client's Vercel file so `main` stops deploying, **When** the gates run, **Then** the deploy-config check fails and says which rule was broken.

---

### User Story 2 - Pull requests merge without a Vercel check (Priority: P1)

A pull request whose checks pass can merge without any Vercel status, because "Vercel" is no longer a required check on `main`. Whether the client still builds is checked by CI, which already builds it for frontend changes.

**Why this priority**: Without this, turning previews off blocks every merge.

**Independent Test**: The manual setup guide lists "CI summary" as the only required check and says Vercel is not one; a pull request opened after the change merges with CI summary green and no Vercel status.

**Acceptance Scenarios**:

1. **Given** Chris has removed "Vercel" from the `main` ruleset, **When** a pull request's CI summary passes, **Then** it can merge with no Vercel status.
2. **Given** a frontend change breaks the client build, **When** CI runs, **Then** CI summary fails.

---

### User Story 3 - Agents are told not to wait for or start deployments (Priority: P2)

The agent guide, the constitution and the setup docs say that the repository has no preview deployments, that `main` is the only branch that deploys dev, and that agents never start a Vercel deployment by hand (for example through the Vercel connector) to satisfy a check or to preview a branch.

**Why this priority**: A manual deployment costs the same as a preview and was one of the ways the limit was reached; written rules stop agents from working around the setting.

**Independent Test**: Read `CLAUDE.md`, the constitution and `docs/setup/`; each states the rule, and none tells an agent to wait for a Vercel preview or check.

**Acceptance Scenarios**:

1. **Given** an agent reads `CLAUDE.md`, **When** it looks up how pull requests are checked, **Then** it finds that only CI summary is required and that it must not start Vercel deployments by hand.
2. **Given** an agent reads the constitution's technology constraints, **When** it reads the hosting line, **Then** it says dev deploys only from `main` and previews are not used, and the constitution's version and amendment date are updated.

### Edge Cases

- Branches with a slash in the name (for example `claude/project-thread-x`) are covered too: the project setting applies to every branch that is not the production branch.
- Feature branches created before this change need nothing: the project setting stops their previews whatever files they carry.
- The prod project (phase 4) has no Git connection and deploys only from the release workflow, so the settings file's Git rules must not change how prod deploys; the prod settings note is updated to match.
- While the temporary project setting that stops `main` deployments is on (Dec 11 to 12), merges to `main` start a deployment that Vercel cancels before building; the repository settings file is not changed for this, and the setup guide says how to undo it.
- The release workflow, device builds and deploy-dev automation do not create Vercel previews and are unchanged.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The repository MUST record the dev Vercel project's deployment settings (preview deployments disabled, production branch `main`, root directory `apps/client`) in a settings file next to the prod one, so the setting is written down, reviewed and can be restored by hand.
- **FR-002**: The deploy-config gate MUST fail when the dev settings file is missing, turns previews on, or names a production branch other than `main`, and (as today) when the client's Vercel file turns off Git deployments; it MUST pass for the committed files. Each failure message MUST name the broken rule.
- **FR-003**: The gate's tests MUST cover each rule in FR-002, with 100% coverage of changed lines.
- **FR-004**: The prod settings note (`deploy/vercel-prod.project.json`) MUST keep saying the prod project has no Git connection, and MUST point to the dev settings file for how previews are turned off.
- **FR-005**: The constitution MUST state that dev deploys only from `main`, that the repository uses no preview deployments, and that agents never start Vercel deployments by hand; its version MUST rise (minor) with an updated amendment date.
- **FR-006**: `CLAUDE.md` MUST state that CI summary is the only required check on `main`, that pushes to branches do not deploy, and that agents never start a Vercel deployment by hand through any tool.
- **FR-007**: The manual setup guide MUST list the required checks on `main` ("CI summary" only), record that "Vercel" was removed (Dec 11, 2026) and why, and describe the `news-reader-dev` setting "preview deployments disabled" so it can be checked or restored by hand.
- **FR-008**: Nothing in the repository outside `specs/` MAY tell an agent to wait for, trigger or open a Vercel preview.
- **FR-009**: The change MUST NOT alter the release workflow, the prod project plan, or how merges to `main` deploy dev.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: In any 24 hours after this change, deployments equal merges to `main` (about 16 on a busy day), well under the limit of 100.
- **SC-002**: Zero deployments are created by pushes to non-`main` branches after the change.
- **SC-003**: No pull request is blocked waiting for a Vercel status after Chris removes the check.
- **SC-004**: The deploy-config gate catches 100% of the broken settings listed in FR-002 in its tests.

## Assumptions

- Chris removes "Vercel" from the `main` ruleset by hand; agents never edit branch protection (constitution principle II). Until he does, no pull request can merge.
- CI's existing frontend jobs (Android and desktop shells, which run the client build) are enough to catch a broken client build; no new CI job is needed.
- With preview deployments disabled on the project, Vercel creates no deployment and posts no status for a branch push (seen Dec 11: this feature's first push, commit 39e2400, got neither).
- The client's Vercel file (`apps/client/vercel.json`) is not changed: the project setting already does the job, and editing that file would count as a frontend change that needs a screen recording for no visible change.
- Merging `main` into feature branches stays the rule for keeping branches current; with previews off it no longer costs deployments.
