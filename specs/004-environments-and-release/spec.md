# Feature Specification: Environments and release flow

**Feature Branch**: `claude/project-thread-5c0p0k` (spec number 004; the Spec Kit git extension is not installed, so there is no numbered branch)

**Created**: 2026-12-08

**Status**: Draft

**UI impact**: none

**Input**: User description: "Phase 0: wire the dev environment into the repo and define the release flow. Supabase config linked to the dev project, environment variable conventions and a secrets table, Vercel dev and prod project config, a dev deploy workflow and a release workflow that stays inert until prod exists, a render.yaml skeleton with dev and prod environments, and a manual-setup page for Chris. No secrets in the repo."

## Overview

The plan defines three environments: local for each thread, dev that updates on every merge to `main`, and prod that updates only from a `v*` release tag. Dev services already exist (Supabase project `news-reader-dev`, Vercel project `news-reader-dev`). Prod waits for phase 4. This feature puts everything that describes those environments into the repo, so later features add a worker, a migration or a screen without touching deployment plumbing, and so the first real release in phase 4 is a tag, not a project.

The people affected are Chris, who sets every secret by hand in each service and merges every pull request, and the agent threads of later features, who need to know which variable names exist, where a worker's deploy block goes, and how a merge reaches dev. It builds the deploy plumbing only. It creates no prod service, no worker, no table and no UI. CI checks stay in `ci-checks` (spec 002); this feature adds no job to `ci.yml`.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Chris knows exactly what to set by hand, and nothing else is needed (Priority: P1)

One page in the repo lists every secret and setting Chris must enter himself, per environment: what it is, which service stores it, where in that service's settings it goes, which phase needs it, and what breaks without it. It never asks for a value in chat or in a file.

**Why this priority**: Every other story depends on secrets that only Chris can set. A clear list stops threads from asking for secrets in chat and stops deploy jobs from failing mysteriously.

**Independent Test**: Read the page against the plan's configuration table; every variable in that table appears with its owner and store, and none has a value.

**Acceptance Scenarios**:

1. **Given** the manual-setup page, **When** Chris reads the phase 0 section, **Then** he sees each GitHub Actions secret the dev deploy needs (names only), and for each: where to find or create the value in the provider, and which workflow reads it.
2. **Given** a later-phase secret (prod Supabase token, Render prod deploy hooks, signing credentials), **When** Chris looks it up, **Then** it is listed under its phase and marked as not needed yet.
3. **Given** any file added by this feature, **When** it is scanned for secret values, **Then** none is found.

---

### User Story 2 - Merging to main updates dev safely (Priority: P1)

A merge to `main` runs a dev deploy workflow that applies database migrations to the dev Supabase project. While no migrations exist, or the dev secrets are not set yet, the workflow does nothing harmful and says why it did nothing. Vercel and Render dev updates stay with those services' own Git integrations.

**Why this priority**: The data-contract feature (phase 1) lands the first migrations, and they must reach dev without anyone adding plumbing.

**Independent Test**: Run the workflow's logic against a repo with an empty migrations folder and no secrets: it exits successfully with a clear skip notice. Against a repo with a migration and a stubbed database target, it applies the migration to dev only.

**Acceptance Scenarios**:

1. **Given** a merge to `main` with no migration files, **When** the dev deploy runs, **Then** it succeeds and reports that there was nothing to apply.
2. **Given** a merge with a new migration and the dev secrets present, **When** the dev deploy runs, **Then** the migration is applied to the dev project only, never to prod.
3. **Given** the dev secrets are missing, **When** the dev deploy runs, **Then** it skips with a notice naming the missing secret names, and does not fail the merge.
4. **Given** a push to a branch other than `main`, **When** workflows are evaluated, **Then** the dev deploy does not run.
5. **Given** the dev Vercel project, **When** a merge to `main` happens, **Then** it deploys through Vercel's own Git integration, and this feature adds no step for it.

---

### User Story 3 - A release tag is ready for prod, and inert until prod exists (Priority: P1)

A release workflow, triggered by a `v*` tag, applies migrations to prod, calls the prod Render deploy hooks, and promotes the web build on the prod Vercel project. Every prod job checks that its prod secrets exist and skips with a notice when they do not, so tagging before phase 4 changes nothing and fails nothing.

**Why this priority**: The release flow is a Phase 0 deliverable, and an untested release path is the likeliest thing to break on release day. The first prod release in phase 4 should only need Chris to add the prod secrets.

**Independent Test**: Run the release workflow logic for a `v0.0.0-test` tag with no prod secrets: every prod job skips with a notice and the run succeeds. With stubbed secrets and stubbed endpoints, each prod step runs in order: migrations, then deploy hooks, then web promotion.

**Acceptance Scenarios**:

1. **Given** a `v*` tag and no prod secrets, **When** the release runs, **Then** every prod job reports "skipped: prod not configured" and the run is green.
2. **Given** a `v*` tag and all prod secrets, **When** the release runs, **Then** it requires the dev deploy for that commit to have passed first, then applies prod migrations, calls each prod deploy hook, and promotes the web build, in that order.
3. **Given** a failing prod migration, **When** the release runs, **Then** the hooks and promotion do not run.
4. **Given** a tag that is not `v*`, or a branch push, **When** workflows are evaluated, **Then** the release does not run.
5. **Given** a prod secret value, **When** the workflow runs, **Then** it never prints it in logs, and secrets are passed only to the step that needs them.

---

### User Story 4 - A thread can run the database locally and knows the env conventions (Priority: P2)

The repo has Supabase config for a local stack seeded from `supabase/seed`, a `migrations` folder that stays empty for the data-contract feature, and a link to the dev project. Each app and service has a `.env.example` listing variable names only. A checked-in list of required variable names per environment, and a check over it, make sure no listed secret ever appears with a value in a committed file.

**Why this priority**: Phase 1 features build against this immediately, but nothing in phase 0 breaks without it.

**Independent Test**: Run the local-stack command in a clean clone (where Docker exists) and see the stack come up with the seed applied; add a fake secret value to a tracked file and see the secrets check fail.

**Acceptance Scenarios**:

1. **Given** a clean clone, **When** the documented local-stack command runs, **Then** a local database starts from the repo config, the empty migrations folder applies cleanly, and the seed placeholder loads.
2. **Given** `apps/client` and each future service, **When** a thread adds a variable, **Then** it adds the name to that package's `.env.example` and to the required-names list, and the check fails if one is missing from the other.
3. **Given** a tracked file that contains a value for a listed secret name, a private key block, or a token-shaped string, **When** the secrets check runs, **Then** it fails and names the file and line, without echoing the value.
4. **Given** a real `.env` file on a developer's machine, **When** git status is read, **Then** it is ignored and cannot be staged.

---

### User Story 5 - Render and Vercel config are ready for the features that use them (Priority: P2)

A `render.yaml` skeleton defines the Render project with a dev and a prod environment and an environment group scoped to each, and no worker services. The `apps/client` Vercel config for dev stays as built by the scaffold; the prod Vercel project's settings (Git deployments off) are prepared as a checked-in file but the prod project is not created.

**Why this priority**: Worker features add their own block to a file that already exists with the right shape, which avoids edit collisions across parallel threads.

**Independent Test**: Validate `render.yaml` with Render's own validation, if available, or the repo's schema check; confirm it has no services and no secret values. Confirm the prod Vercel settings file turns off Git deployments.

**Acceptance Scenarios**:

1. **Given** the skeleton, **When** a worker feature adds a service block, **Then** it needs no change to any other part of the file, and every service name carries a `-dev` or `-prod` suffix (unique names are required across a workspace).
2. **Given** any secret variable in `render.yaml`, **When** the file is reviewed, **Then** it is declared as asking for a value at creation, never with a value.
3. **Given** the prod Vercel settings, **When** read, **Then** Git deployments are disabled, and a note says the project is created in phase 4.

---

### Edge Cases

- The release tag is pushed before prod exists: all prod jobs skip and the run is green (Story 3).
- A migration passes on dev and fails on prod: the release stops before hooks and promotion, and the failure message says prod is unchanged except for migrations already applied; migrations are forward-only, so the fix is a new migration.
- Two merges to `main` in quick succession: dev deploys run one at a time, in order, never concurrently against the same database.
- The Supabase free-plan pause or an unreachable dev project: the dev deploy fails with a message naming the project, rather than silently passing.
- A new secret appears in the plan that is not in the required-names list: the list and the manual-setup page are updated together, and the check fails if they disagree.
- A future feature adds a worker without a `-dev`/`-prod` suffix: a check over `render.yaml` rejects it.
- Someone pastes a secret into `.env.example` as a "sample": the secrets check flags it like any other value.
- The dev deploy and the release both touch workflow files owned by `ci-checks`: they do not; each feature owns its own workflow files and none edits `ci.yml`.

## Clarifications

### Session 2026-12-08 (planning)

- Prod Vercel "Git deployments off" cannot be set in `apps/client/vercel.json`, because the dev and prod projects share that file and the setting would also stop dev deploys. Instead the prod project is created in phase 4 without a Git connection, its settings are checked in as `deploy/vercel-prod.project.json`, and the release workflow builds and deploys prod with the Vercel CLI. "Promote the prod web build" (FR-008) therefore means "build with prod values and publish to prod", because promoting a dev build would carry dev values. FR-014's intent (prod changes only through the release) is unchanged. See plan, Research R3.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The repo MUST contain Supabase CLI config for a local stack, linked to the dev project by its project reference (an identifier, not a secret), a `migrations` folder left empty for the data-contract feature, and a seed placeholder that loads without error.
- **FR-002**: A documented command MUST start the local stack and apply migrations and seed from the repo.
- **FR-003**: This feature MUST NOT create tables, policies, functions or any other schema object. Only `data-contract` or a later explicit contract-change feature does (constitution principle V).
- **FR-004**: Each app and service folder MUST have a `.env.example` listing variable names and no values, and a single checked-in list MUST name every required variable per environment, with the service that stores it.
- **FR-005**: A secrets check MUST fail when a tracked file contains a value for a listed secret name, a private key block, or a token-shaped string; it MUST name the file and line and MUST NOT print the value. It MUST run in pre-commit for staged files and be callable from CI, scoped through `tooling/scopes.yaml`.
- **FR-006**: A consistency check MUST fail when `.env.example` files, the required-names list and the manual-setup page disagree on variable names.
- **FR-007**: A dev deploy workflow MUST run on pushes to `main` only, apply migrations to the dev Supabase project only, serialize runs, and succeed with a skip notice when there are no migrations or the dev secrets are missing.
- **FR-008**: A release workflow MUST run on `v*` tags only, and run these steps in order: confirm the dev deploy for the tagged commit passed, apply prod migrations, call each prod deploy hook, promote the prod web build. A failed step MUST stop the later ones.
- **FR-009**: Every prod job MUST skip with a visible notice, and not fail, when its prod secrets are not set, so the workflow can be tagged and tested before prod exists.
- **FR-010**: Workflows MUST pin action versions, grant the least token permission each job needs, pass each secret only to the step that uses it, and never echo a secret. No workflow MUST be able to merge, approve or change branch protection or repository secrets (constitution principle II and IX).
- **FR-011**: The workflows' logic for "nothing to do", "missing secrets", ordering and stopping on failure MUST have tests that run without network access or real secrets, using stubs, written before the workflows.
- **FR-012**: `render.yaml` MUST define one Render project with a dev and a prod environment, each with an environment group, and MUST contain no services and no secret values. Its structure MUST be validated by a test against Render's published blueprint format.
- **FR-013**: A check MUST reject any service added to `render.yaml` whose name lacks a `-dev` or `-prod` suffix, or whose secret variable carries a value.
- **FR-014**: The prod Vercel settings MUST be checked in with Git deployments disabled and clearly marked as unused until phase 4. The `news-reader-dev` Vercel config MUST stay as the scaffold left it, and the prod Vercel project MUST NOT be created.
- **FR-015**: A manual-setup page under `docs/` MUST list every secret and setting Chris sets by hand, grouped by phase, with the store, the exact settings location, the consuming workflow or service, and the failure if absent. It MUST never request a value in chat, and MUST state that threads never ask for one.
- **FR-016**: This feature MUST NOT edit `.github/workflows/ci.yml`, `.claude/`, `CLAUDE.md`, `docs/experiments/`, `packages/contracts` or `supabase/migrations`. Any CLAUDE.md line it needs is requested through the coordinator.
- **FR-017**: Every script this feature adds MUST have tests written first, coverage at or above the package floor and 100% on changed lines, and the repo's own gates MUST pass on its pull request.
- **FR-018**: No secret, token, password or connection string with credentials MUST appear in any file, commit message or pull request text this feature adds.

### Key Entities

- **Environment**: One of local, dev, prod; what runs in it, what updates it and when.
- **Secret**: A named value set by hand in one service's settings; has an owner, a store, a phase, and the workflow or service that reads it.
- **Required-names list**: The checked-in, value-free inventory of variable names per environment and consumer.
- **Dev deploy**: The workflow that carries a merge to `main` to the dev database.
- **Release**: A `v*` tag and the ordered prod steps it triggers.
- **Deploy hook**: A Render URL-with-token that triggers a prod worker deploy; treated as a secret.
- **Manual-setup page**: The list of what Chris does by hand, and when.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A merge to `main` with no migrations leaves dev unchanged and the run is green, 100% of the time, with or without secrets set.
- **SC-002**: Pushing a test `v*` tag before prod exists produces a green run in which all four prod steps report a skip, and changes nothing in any service.
- **SC-003**: With stubbed secrets and endpoints, the release's four prod steps run in the stated order, and a failure at any step prevents all later steps (tested for each step, 4 of 4).
- **SC-004**: The secrets check catches 100% of the planted examples in its test set (a value for a listed name, a private key block, a token-shaped string, a value in `.env.example`) and passes a clean tree.
- **SC-005**: Every variable in the plan's configuration table appears on the manual-setup page, in the required-names list, and in the matching `.env.example` (when a consumer exists), verified by the consistency check.
- **SC-006**: From a clean clone with Docker available, the local database starts and the seed placeholder loads in under 5 minutes.
- **SC-007**: A worker feature can add its Render service block with a change only inside that block (no other lines of `render.yaml` change), verified by a test that adds a sample block.
- **SC-008**: Zero secret values exist in any file, commit message or pull request text added by this feature.

## Assumptions

- Spec 001 `repo-scaffold` is merged: workspaces, Lefthook gates, `scopes.yaml`, coverage floors and the `apps/client` Vercel config exist and are used as they are.
- The dev Supabase project (`news-reader-dev`, ref `qsbqhqliqrcvonscupyd`) and Vercel project (`news-reader-dev`, Root Directory `apps/client`) already exist. Render has no services yet. Prod services are created in phase 4 by the `prod-environment` feature; this feature only prepares the files they will use.
- Chris sets all secrets by hand in each provider; the Supabase access token for deploys is a personal access token he creates, and the database password is set in GitHub Actions secrets. An external secrets manager is deferred, per the plan.
- Vercel dev deploys and Render dev deploys use those services' own Git integrations on merge to `main`; this feature adds no workflow step for either. Prod web promotion and prod worker deploys are the only provider calls the release workflow makes.
- Whether the Render blueprint format supports projects and environments exactly as the plan describes is verified during planning against Render's documentation; if it does not, the plan records the closest supported shape and Chris is told in the plan, since that changes how dev and prod are separated.
- Workflow secrets that gate dev deploys are GitHub Actions repository secrets, not environment-scoped ones, until branch protection exists; this is revisited in phase 4.
- Because branch protection and CODEOWNERS are not enabled (free plan), a malicious or mistaken edit to a workflow cannot be blocked by GitHub; the workflow check in `ci-checks` and Chris's review are the only guard. This feature keeps workflow logic in small tested scripts so review is easy.
- The workflows are tested by running their logic locally with stubs; the real runs are first observed on the pull request that adds them and on the first merge to `main`.
- The e2e check "does the pull request build the web app" belongs to `ci-checks`.
