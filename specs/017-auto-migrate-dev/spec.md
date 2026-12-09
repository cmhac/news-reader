# Feature Specification: Dev deploy automation

**Feature Branch**: `017-auto-migrate-dev`

**Created**: 2026-12-09

**Status**: Draft

**UI impact**: none

**Input**: User description (scope widened by Chris on Dec 9 to four automations, listed first): "(1) Apply Supabase migrations to dev on merge to main. (2) Render blueprint auto-sync from main, so new cron jobs and config deploy on merge, secrets still set by hand. (3) Seed sync: apply the source seed file to dev on merge when it changes. (4) Supabase auth configuration as code (Google provider, redirect URLs), pushed from CI to dev, with secrets in GitHub secrets. Original brief for (1): Automatic Supabase migrations for dev. A GitHub Actions workflow applies the repo's supabase/migrations to the dev Supabase project on every merge to main that touches supabase/migrations, replacing manual migration runs. Spec 004 already added a deploy workflow that tries this but skips because its secrets are not set and its password handling was never verified. Make that path work and be trustworthy for dev: only run when migrations change, first real run verified, clear failure reporting, a preview of pending migrations on pull requests that touch migrations, pinned action versions, secrets named exactly and set by hand. Prod is out of scope but the path to it stays clean. Also list other CI/CD steps worth adding later, as recommendations only."

## Clarifications

### Session 2026-12-09

Chris was not asked each question one by one; the thread answered with the recommended default so the spec could reach his approval quickly. He reviews these answers with the spec and can change any of them.

- Q: Is this one feature or four? → A: One feature, "dev deploy automation", one pull request (Chris, Dec 9). The branch and folder keep the name `017-auto-migrate-dev` because the branch is already pushed and renaming is not allowed.
- Q: When must the Render blueprint apply, and what about changes that add secrets? → A: On a push to main that changes `render.yaml`, via Render's own blueprint sync if it can be turned on for the dev environment, otherwise a CI step. Secrets in the blueprint stay "set by hand in the dashboard"; a new service with a missing secret shows up as a failed or pending service in the summary, never as a silent success.
- Q: What does the seed sync do to rows that were removed from the seed file? → A: Nothing. It only adds and updates sources named in the file (the source-admin tool's existing apply behaviour) and never deletes; removals stay a manual action.
- Q: Which auth settings are managed as code, and which stay out? → A: Non-secret auth settings: site URL, redirect URLs, and enabling the Google provider. The Google client id and secret come from GitHub secrets and are never in the repository. Anything not named in the repository's config is never sent and stays as it is in the dashboard; the run reports any named setting whose dashboard value it overwrote.
- Q: How is a failed migration run reported to Chris? → A: The run fails (GitHub emails the repository owner for failed runs) and the run summary names the failing migration and the database error. No issue is opened and nothing else is notified.
- Q: Which pull requests get the preview, given the preview uses dev credentials? → A: Only pull requests from branches in this repository that change migrations. Fork pull requests never get secrets, so the preview is skipped for them. The preview is read-only (it reports pending migrations and never applies them).
- Q: Which changes trigger a post-merge run? → A: Any change under the migrations folder only. The Supabase config file and the database tests do not trigger a run; a manual start covers any other case.
- Q: When a migration-changing push finds a secret missing, fail or skip? → A: Fail, naming the secret. A push that changes no migration never checks secrets. (Spec 004's skip-with-notice stays only for prod, and for dev runs started before this feature's secrets exist, where it was the intended behaviour; after this feature a missing dev secret on a migration push is a visible failure.)
- Q: Does a failed or skipped preview block merging? → A: A real mismatch found by the preview fails the "Migration preview" check (it blocks merging once Chris makes that check required; CI summary itself cannot hold it because CI uses no secrets). A skip (fork, secrets missing) never fails.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - A merged migration reaches the dev database by itself (Priority: P1)

Chris merges a pull request that adds a migration. Without anyone running a command, the dev database has that migration applied shortly afterwards. If something goes wrong (a bad migration, a wrong password, an unreachable database), the failure is visible straight away with the reason and what to do next, instead of the dev database silently falling behind the repository.

**Why this priority**: This is the whole point; today migrations are applied by hand, and the existing workflow has never actually applied anything.

**Independent Test**: With the secrets set, merge (or manually start the workflow for) a commit on main that adds a harmless migration, then read the dev database's migration history and the run summary. The migration is listed once, and the summary says which migrations were applied.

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

### User Story 5 - Render picks up blueprint changes on merge (Priority: P2)

When a merged pull request changes `render.yaml` (a new cron job, a changed schedule, a new environment group), the dev Render environment reflects it without anyone opening the dashboard. Secrets stay set by hand; a service that is missing one shows as such.

**Independent Test**: Merge a change that adds or edits a service in the blueprint; the dev environment shows the change and the run summary says what changed.

**Acceptance Scenarios**:

1. **Given** a merge that changes the blueprint, **When** it lands, **Then** dev's services match the blueprint and the summary lists created, changed and unchanged services.
2. **Given** a merge that changes nothing in the blueprint, **When** it lands, **Then** Render is not touched.
3. **Given** a new service whose secrets are not yet set, **When** the blueprint applies, **Then** the summary names the service and the missing variable names (never values).
4. **Given** the blueprint is invalid or Render rejects it, **When** it runs, **Then** the run fails with Render's reason and nothing partial is hidden.

---

### User Story 6 - The source seed reaches dev when it changes (Priority: P2)

When a merge changes the source seed file, the dev database's source list is brought in line: new sources added, changed ones updated, nothing deleted.

**Independent Test**: Merge a change adding one source to the seed file; dev has that source afterwards, and a second run changes nothing.

**Acceptance Scenarios**:

1. **Given** a merge that adds or edits sources in the seed file, **When** it lands, **Then** dev's catalogue matches those entries and the summary lists added and updated sources.
2. **Given** no change to the seed file, **When** a merge lands, **Then** the dev database is not contacted for seeding.
3. **Given** a seed entry fails validation, **When** the sync runs, **Then** nothing is written and the summary names the entry and the problem.
4. **Given** the migrations in the same merge create or change the tables the seed needs, **When** both run, **Then** migrations finish first and the seed runs only after, or the seed waits and says so.

---

### User Story 7 - Auth settings are code (Priority: P2)

The site URL, the allowed redirect URLs and the Google sign-in provider for dev live in the repository's Supabase config. A merge that changes them updates dev's auth settings from CI, so sign-in does not depend on someone clicking through the dashboard.

**Independent Test**: Change a redirect URL in the config and merge; dev's auth settings show it. Revert; they follow.

**Acceptance Scenarios**:

1. **Given** a merge that changes auth settings in the config, **When** it lands, **Then** dev's auth settings match and the summary lists what changed.
2. **Given** the Google client id and secret are GitHub secrets, **When** the push runs, **Then** they are supplied to the push and appear nowhere in the repository, logs or summary.
3. **Given** a required auth secret is missing, **When** the run needs it, **Then** it fails naming the secret.
4. **Given** dev's dashboard settings differ from the repository, **When** the run happens, **Then** the summary reports what it overwrote.
5. **Given** a merge that changes no auth setting, **When** it lands, **Then** the dev auth settings are not touched.

---

### Edge Cases

- The dev database was changed by hand (for example through the Supabase dashboard or an assistant's tool) so its migration history no longer matches the repository: the run must fail with an explanation and never try to repair history on its own.
- A migration file is edited after being applied: the preview flags it; the post-merge run does not re-apply it.
- A migration timestamp is older than the newest applied one: reported with the fix (rename to a newer timestamp), not applied silently out of order.
- The Supabase service is down or the access token expired: a clear failure naming the likely cause, and the run can be repeated safely by hand.
- Re-running a successful run is harmless.
- The dev database password or token rotates: only the secret changes.
- Pull requests that stack on other pull requests (not based on main) still get the preview of their own migrations only when the secrets are available, and never apply anything.
- The preview runs a pull request's own code with the dev database password, so only branches of this repository get it. That is accepted because every branch there is Chris's or one of his agents'; a fork never gets secrets.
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
- **FR-008**: The pull request preview (its own check, "Migration preview", because CI uses no secrets) MUST run only for pull requests from branches in this repository that change migrations, MUST be read-only against the database, MUST NOT run for pull requests that do not change migrations, MUST skip with a notice when secrets are unavailable (forks), and MUST NOT fail or hang because of that skip. A mismatch it reports (edited applied migration, out-of-order timestamp, drifted dev history) MUST fail the preview check, which blocks merging once Chris adds it to the main ruleset's required checks.
- **FR-009**: Secrets MUST be set by hand by Chris in GitHub; their exact names MUST be the same in the workflow, the required-environment list, the setup guide and the pull request description, and a repository check MUST fail when they drift apart. No secret value may appear in the repository, logs or summaries.
- **FR-010**: Every third-party action used MUST be pinned to a full commit SHA with its version in a comment, matching the existing workflows, and the CLI version MUST be pinned.
- **FR-011**: The migration steps MUST be reusable per target so that prod can later reuse them with its own project reference and secrets; prod MUST NOT be applied by anything in this feature.
- **FR-012**: The first real run against dev MUST be verified by the thread (or its result recorded by Chris) and the evidence recorded in the pull request: the dev migration history lists the repository's migrations afterwards.
- **FR-013**: The behaviour MUST work with the main ruleset (CI summary and Vercel required): the workflow must not add a required check that can be skipped into a permanent pending state, and must not require pushing to main directly.
- **FR-014**: The pull request MUST include a short list of other CI/CD steps worth adding later, each with a one-line reason; none of them are built here.

- **FR-015**: A push to main that changes `render.yaml` MUST bring the dev Render environment in line with it; a push that does not change it MUST NOT touch Render. Render secrets are never in the repository or in CI; the summary reports missing variable names only.
- **FR-016**: A push to main that changes the source seed file MUST add or update the listed sources in dev after any migrations from the same push have been applied, MUST validate the file before writing, and MUST NOT delete anything.
- **FR-017**: Dev's non-secret auth settings (site URL, redirect URLs, Google provider on or off) MUST live in the repository's Supabase config and MUST be pushed to dev on a push to main that changes the config's auth section; the Google client id and secret MUST come from GitHub secrets.
- **FR-018**: Every automation in this feature MUST share the same rules as migrations: runs serialised per target, a summary on every run stating applied, up to date, failed or skipped with the reason, loud failure on missing secrets, pinned action SHAs, and a manual start for first runs and recovery.
- **FR-019**: Every new GitHub secret or Render/Supabase credential this feature needs MUST be listed by exact name in the required-environment list, the setup guide and the pull request description, with where to get it, and a repository check MUST fail when they drift apart.
- **FR-020**: Prod MUST NOT be touched by any part of this feature; each automation MUST be parameterised by target so prod can be added later.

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
- The secrets are named per environment so prod can have its own (Chris, Dec 9): `SUPABASE_ACCESS_TOKEN_DEV` is a token scoped to the dev project only. The dev database password `SUPABASE_DB_PASSWORD_DEV` is optional: when the token has Supabase's "database token access" the CLI can connect with the token alone (first real run proves it); the password is only a fallback.
- Auth settings live in `supabase/config.jsonc` (the Supabase CLI 3.5 replaced `config.toml`); the plan confirms how that file is pushed to a hosted project.
- Nothing here runs the pgTAP tests or local-database checks again; those stay in CI's database scope.
- The pull request preview (FR-007) covers migrations only; a preview for blueprint, seed and auth changes is a later addition.
- Prod, and preview databases per pull request (Supabase branching), are out of scope. Seed data is in scope only through the seed sync (FR-016).
- Apply happens only after merge. Applying before merge is rejected because it would change dev for a pull request that may never merge.
