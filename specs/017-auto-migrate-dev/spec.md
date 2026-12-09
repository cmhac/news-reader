# Feature Specification: Automatic migrations for dev

**Feature Branch**: `017-auto-migrate-dev`

**Created**: 2026-12-09

**Status**: Draft

**UI impact**: none

**Input**: User description: "Automatic Supabase migrations for dev. A GitHub Actions workflow applies the repo's supabase/migrations to the dev Supabase project on every merge to main that touches supabase/migrations, replacing manual migration runs. Spec 004 already added a deploy workflow that tries this but skips because its secrets are not set and its password handling was never verified. Make that path work and be trustworthy for dev: only run when migrations change, first real run verified, clear failure reporting, a preview of pending migrations on pull requests that touch migrations, pinned action versions, secrets named exactly and set by hand. Prod is out of scope but the path to it stays clean. Also list other CI/CD steps worth adding later, as recommendations only."

## Clarifications

### Session 2026-12-09

Chris was not asked each question one by one; the thread answered with the recommended default so the spec could reach his approval quickly. He reviews these answers with the spec and can change any of them.

- Q: How is a failed migration run reported to Chris? → A: The run fails (GitHub emails the repository owner for failed runs) and the run summary names the failing migration and the database error. No issue is opened and nothing else is notified.
- Q: Which pull requests get the preview, given the preview uses dev credentials? → A: Only pull requests from branches in this repository that change migrations. Fork pull requests never get secrets, so the preview is skipped for them. The preview is read-only (it reports pending migrations and never applies them).
- Q: Which changes trigger a post-merge run? → A: Any change under the migrations folder only. The Supabase config file and the database tests do not trigger a run; a manual start covers any other case.
- Q: When a migration-changing push finds a secret missing, fail or skip? → A: Fail, naming the secret. A push that changes no migration never checks secrets. (Spec 004's skip-with-notice stays only for prod, and for dev runs started before this feature's secrets exist, where it was the intended behaviour; after this feature a missing dev secret on a migration push is a visible failure.)
- Q: Does a failed or skipped preview block merging? → A: A real mismatch found by the preview (edited applied migration, out-of-order timestamp, dev drift) fails the preview job and therefore CI summary. A skip (fork, secrets missing) never blocks.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - A merged migration reaches the dev database by itself (Priority: P1)

Chris merges a pull request that adds a migration. Without anyone running a command, the dev database has that migration applied shortly afterwards. If something goes wrong (a bad migration, a wrong password, an unreachable database), the failure is visible straight away with the reason and what to do next, instead of the dev database silently falling behind the repository.

**Why this priority**: This is the whole point; today migrations are applied by hand, and the existing workflow has never actually applied anything.

**Independent Test**: With the two secrets set, merge (or manually start the workflow for) a commit on main that adds a harmless migration, then read the dev database's migration history and the run summary. The migration is listed once, and the summary says which migrations were applied.

**Acceptance Scenarios**:

1. **Given** the secrets are set and the dev database has none of the repository's migrations, **When** the workflow runs on main, **Then** all migrations are applied in order and the run summary lists them.
2. **Given** the dev database already has every migration in the repository, **When** the workflow runs, **Then** nothing changes and the summary says dev is up to date.
3. **Given** a migration that fails partway, **When** the workflow runs, **Then** the run fails, the summary shows the failing migration and the database's error message, and nothing after it is applied.
4. **Given** a push to main that changes no file under the migrations folder, **When** it lands, **Then** no migration run happens (and the deploy workflow's other, non-database jobs are unaffected).
5. **Given** two merges land close together, **When** both trigger a run, **Then** the runs happen one after the other, never at the same time, and the second sees the first's result.
6. **Given** a required secret is missing, **When** the workflow runs, **Then** it fails loudly for a migration change (a skipped step is not a silent pass) and names the missing secret, rather than reporting success.

---

### User Story 2 - A pull request shows what it would apply (Priority: P2)

Chris, or an agent, opens a pull request that adds or changes migrations. The pull request shows which migrations are pending against dev, without applying them, so a surprise (an older migration edited after it was applied, a migration dated before one already applied, a drifted dev database) is caught before merge instead of during the post-merge run.

**Why this priority**: It makes the automatic run safer, but the automatic run delivers value without it.

**Independent Test**: Open a pull request that adds a migration file; the preview reports exactly that file as pending and applies nothing. Open one that edits an already-applied migration; the preview flags it.

**Acceptance Scenarios**:

1. **Given** a pull request that adds one new migration, **When** its checks run, **Then** a summary lists that migration as pending against dev and the dev database is unchanged.
2. **Given** a pull request that touches no migrations, **When** its checks run, **Then** the preview does not run and does not show as failing or pending.
3. **Given** a pull request from a fork, or a run where the secrets are unavailable, **When** the preview would run, **Then** it is skipped with a notice and never fails the pull request's required checks.
4. **Given** the repository and the dev database disagree in a way the push would reject (for example a migration older than the newest applied one), **When** the preview runs, **Then** it reports the disagreement and how to fix it.

---

### User Story 3 - Chris sets it up once, from one list (Priority: P2)

Chris is told exactly which two GitHub secrets to create, where to get each value, and how to confirm it works, in the pull request and in the setup guide. After he creates them, the next relevant merge works with no further changes.

**Why this priority**: Without the secrets nothing runs; but the list already exists in the setup guide, so this story is mostly accuracy and a verification step.

**Independent Test**: Follow the setup guide on a clean checkout of its instructions: create the secrets, start the workflow by hand, see a green run that reports dev up to date or lists what it applied.

**Acceptance Scenarios**:

1. **Given** the setup guide, **When** Chris follows it, **Then** the secret names in it match the names the workflow reads, character for character (a repository check enforces this).
2. **Given** the secrets are set, **When** Chris starts the workflow by hand, **Then** it runs the same path as a merge to main and reports the result.

---

### User Story 4 - Prod can be added later without redoing this (Priority: P3)

When the prod database exists (phase 4), turning on prod migrations means adding its secrets and pointing the same migration steps at a second target, not rewriting the workflow. Prod is never touched by this feature.

**Why this priority**: Only matters later; the requirement now is not to paint into a corner.

**Independent Test**: Read the workflow and release workflow: the migration steps are shared or parameterised by target, and no dev-specific value is hard-coded in a place prod would need to change.

**Acceptance Scenarios**:

1. **Given** this feature is merged, **When** the prod secrets are absent, **Then** the existing prod behaviour of the release workflow (skip with a notice) is unchanged.

---

### Edge Cases

- The dev database was changed by hand (for example through the Supabase dashboard or an assistant's tool) so its migration history no longer matches the repository: the run must fail with an explanation and never try to repair history on its own.
- A migration file is edited after being applied: the preview flags it; the post-merge run does not re-apply it.
- A migration timestamp is older than the newest applied one: reported with the fix (rename to a newer timestamp), not applied silently out of order.
- The Supabase service is down or the access token expired: a clear failure naming the likely cause, and the run can be repeated safely by hand.
- Re-running a successful run is harmless.
- The dev database password or token rotates: only the secret changes.
- Pull requests that stack on other pull requests (not based on main) still get the preview of their own migrations only when the secrets are available, and never apply anything.
- Migrations that need elevated or destructive operations (dropping a table with data) are not specially blocked; the pull request review is the control.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: On every push to main that changes anything under the migrations folder, the system MUST apply all pending migrations to the dev database and nothing else.
- **FR-002**: The system MUST NOT run a migration step for pushes to main that change no migration, and MUST allow the same run to be started by hand for a first run and for recovery.
- **FR-003**: Runs MUST be serialised: never two migration runs against dev at once, and a run in progress is never cancelled halfway.
- **FR-004**: The run summary MUST state, for every run, one of: migrations applied (with names), already up to date, failed (with the failing migration and the database error), or skipped (with the reason).
- **FR-005**: A missing required secret on a run that has migration changes MUST fail the run and name the secret; it MUST NOT be reported as success.
- **FR-006**: The system MUST never modify, repair or reset the dev database's migration history, and MUST never run destructive reset commands against a hosted database.
- **FR-007**: On pull requests that change migrations, the system MUST report which migrations are pending against dev without applying anything, and flag history mismatches with how to fix them.
- **FR-008**: The pull request preview MUST run only for pull requests from branches in this repository that change migrations, MUST be read-only against the database, MUST NOT run for pull requests that do not change migrations, MUST skip with a notice when secrets are unavailable (forks), and MUST NOT make the required "CI summary" check fail or hang because of that skip. A mismatch it reports (edited applied migration, out-of-order timestamp, drifted dev history) MUST fail the preview and so CI summary.
- **FR-009**: Secrets MUST be set by hand by Chris in GitHub; their exact names MUST be the same in the workflow, the required-environment list, the setup guide and the pull request description, and a repository check MUST fail when they drift apart. No secret value may appear in the repository, logs or summaries.
- **FR-010**: Every third-party action used MUST be pinned to a full commit SHA with its version in a comment, matching the existing workflows, and the CLI version MUST be pinned.
- **FR-011**: The migration steps MUST be reusable per target so that prod can later reuse them with its own project reference and secrets; prod MUST NOT be applied by anything in this feature.
- **FR-012**: The first real run against dev MUST be verified by the thread (or its result recorded by Chris) and the evidence recorded in the pull request: the dev migration history lists the repository's migrations afterwards.
- **FR-013**: The behaviour MUST work with the main ruleset (CI summary and Vercel required): the workflow must not add a required check that can be skipped into a permanent pending state, and must not require pushing to main directly.
- **FR-014**: The pull request MUST include a short list of other CI/CD steps worth adding later, each with a one-line reason; none of them are built here.

### Key Entities

- **Migration**: a numbered, timestamped change file in the repository that has either been applied to dev or not.
- **Dev migration history**: the dev database's own record of which migrations it has applied.
- **Run summary**: the human-readable result attached to each workflow run.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: After a merge that adds a migration, the dev database has it applied within 10 minutes with no manual step, in at least 95% of merges (the rest fail visibly).
- **SC-002**: Every failed migration run shows its cause in the run summary without opening the raw log.
- **SC-003**: Zero merges to main that change no migration trigger a database connection.
- **SC-004**: Every pull request that adds or edits a migration shows its pending-migration preview before it can be merged, when secrets are available.
- **SC-005**: Chris completes the one-time setup in under 10 minutes using only the setup guide.
- **SC-006**: Re-running the workflow N times on an unchanged repository leaves the dev migration history identical.

## Assumptions

- The dev project is news-reader-dev (reference qsbqhqliqrcvonscupyd). Its reference is an identifier, not a secret, and stays in the workflow.
- The dev database has an empty migration history today (verified Dec 9); the first run applies all seven existing migrations.
- Spec 004's deploy workflow and its planning gate are the starting point; this feature changes them rather than adding a parallel workflow.
- The two secrets are `SUPABASE_ACCESS_TOKEN` and `SUPABASE_DB_PASSWORD_DEV`, already listed in the setup guide and the required-environment list.
- Nothing here runs the pgTAP tests or local-database checks again; those stay in CI's database scope.
- Prod, preview databases per pull request (Supabase branching) and seed data in hosted databases are out of scope.
- Apply happens only after merge. Applying before merge is rejected because it would change dev for a pull request that may never merge.
