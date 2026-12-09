# Feature Specification: News scheduler cron jobs

**Feature Branch**: `013-news-scheduler-cron`

**Created**: 2026-12-09

**Status**: Draft

**UI impact**: none

**Input**: User description: "News scheduler: a scheduled job that runs every 10 minutes and, in one pass, fetches every due news feed and queues enrichment for the new items; a second scheduled job (every 10 minutes) that works through the enrichment queue; both defined as Render cron jobs for dev and prod; plus a way to run one pass by hand against a few chosen test sources on the dev database, so Chris can do one real ingest run before any UI exists."

## Clarifications

### Session 2026-12-09

Answered unattended by the thread from the coordinator's brief and the recommended option (Chris approves the spec before planning and can overturn any of these).

- Q: How long may one pass run inside a 10-minute tick? → A: A pass stops claiming new work after 7 minutes and exits cleanly, leaving unfinished work due for the next tick.
- Q: Does a source that fails to fetch make the whole job fail? → A: No. A per-source failure is recorded against the source (with its backoff) and the job exits successfully; only an unexpected crash exits with failure.
- Q: How are test sources chosen for the manual run? → A: By naming sources (their slug or id) on the command line; a list is also accepted from a file. No new table or flag is added to the database.
- Q: Does the manual run write to the real dev database? → A: Yes, the same tables as a scheduled run, on news-reader-dev, using the secret key from the environment; `--dry-run` is the safe mode.
- Q: Are the ingest and enrichment passes one command or two? → A: Two entry points (ingest, enrich) so each maps to one Render cron job; the manual run offers both separately, plus one convenience command that runs ingest then enrich once.
- Q: Which dev sources are the test sources? → A: Chris names them at run time; the feature ships no hard-coded list.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Run one real ingest by hand on a few test sources (Priority: P1)

Chris wants to see real news items appear in the dev database before any UI exists. He picks a small set of test sources (a handful of news feeds already in the dev database), runs a single command, and a minute or two later the new items are in the database, each with its link, title and published time, and the ones that lack a description or image are queued for enrichment. A second command works through that queue once, so the same items gain their description and image.

**Why this priority**: It is today's goal. It proves the whole pipeline (sources, fetchers, storage, enrichment) end to end against real sites and the real dev database, and it needs nothing else.

**Independent Test**: With the dev database holding the chosen test sources, run the one-pass command and check that items and queue entries exist for exactly those sources and no others. Run the enrichment pass once and check that queue entries moved to done or to a recorded retry. Both can be tested against a local database with saved fixtures; the real run is Chris's check.

**Acceptance Scenarios**:

1. **Given** three chosen test sources are in the dev database and due, **When** Chris runs one ingest pass limited to those sources, **Then** new items from those sources are stored, a run record shows what was seen and written, and no other source is fetched.
2. **Given** a stored item has no description or no image, **When** the pass finishes, **Then** exactly one enrichment queue entry exists for it; an item that already has both gets none.
3. **Given** the same pass is run again straight away, **When** nothing new was published, **Then** no duplicate items and no duplicate queue entries appear, and sources fetched a moment ago are not fetched again unless Chris forces it.
4. **Given** a chosen source is unreachable or returns bad data, **When** the pass runs, **Then** the other sources still complete, and the failure is recorded against that source and shown in the pass's summary.
5. **Given** the pass is run with a dry-run option, **When** it finishes, **Then** it reports what it would fetch and queue and writes nothing.

---

### User Story 2 - New items arrive on their own every 10 minutes (Priority: P2)

Once deployed, the reader's feed fills without Chris doing anything. Every 10 minutes a scheduled job fetches the sources that are due (each source has its own polling schedule and backoff) and queues enrichment for new items. A second scheduled job, also every 10 minutes, processes the enrichment queue. These replace always-on workers.

**Why this priority**: It is the production shape of the pipeline, but it only matters after the manual run proves the code works.

**Independent Test**: Read the deployment definition and check it declares both jobs for dev and prod on a 10-minute schedule with the required variable names but no values; run each job's entry point against a local database and check it exits cleanly after one pass.

**Acceptance Scenarios**:

1. **Given** the deployment definition, **When** it is checked, **Then** dev and prod each declare an ingest job and an enrichment job on a 10-minute schedule, and no secret value appears anywhere in it.
2. **Given** a run is still going when the next 10-minute tick arrives, **When** the new run starts, **Then** it does not process the same sources or queue entries twice (claims are leased) and does not fail.
3. **Given** a run hits an unexpected failure, **When** it ends, **Then** it exits with a failure status, and the failure is recorded in the pipeline error log so Render and the error routine can see it.

---

### User Story 3 - Know what a run did (Priority: P3)

After any run, scheduled or manual, Chris can see from the database and the job's own log summary how many sources were due, how many were fetched, how many items were new, how many queue entries were created, and which sources failed and why.

**Why this priority**: Makes the first real run and later problems easy to read, but the pipeline works without it.

**Independent Test**: Run a pass against fixtures with one failing source and check the summary and run records.

**Acceptance Scenarios**:

1. **Given** a finished pass, **When** Chris reads its summary, **Then** it lists sources fetched, items seen, new items, queue entries created, and each failure.

### Edge Cases

- A source has no new items: counts as a successful fetch with zero new items.
- An item is stored but queuing its enrichment fails: the item stays, the failure is recorded, and the next pass queues it (queueing is repeatable without duplicates).
- The test-source selection names a source that does not exist or is disabled: the pass stops before fetching anything and says which name is wrong.
- Required variables (database address, secret key, contact address) are missing: the job fails immediately with the names of the missing variables, never their values.
- The politeness rules apply to the manual run exactly as to scheduled runs (identifiable user agent with contact address, per-site spacing, conditional requests, backoff). The manual run is not a way around them.
- Bluesky sources and newsletter mail are in the database but not handled here; the pass ignores them.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The system MUST provide an ingest pass that claims the news sources that are due, fetches them with the existing news fetchers on the shared worker framework, and stores new items, then exits.
- **FR-002**: For every stored item that lacks a description or an image, the ingest pass MUST create exactly one enrichment queue entry, using the fetchers' own rule for which items need enrichment; items that need none get no entry.
- **FR-003**: Creating queue entries MUST be repeatable: running the pass again, or two overlapping runs, never creates a duplicate item or duplicate queue entry.
- **FR-004**: The system MUST provide an enrichment pass that processes the due part of the enrichment queue once and exits, using the existing enrichment worker.
- **FR-005**: The ingest pass MUST stop claiming new work after 7 minutes and exit cleanly. It MUST be able to run against a chosen subset of sources (named on the command line by slug or id, or listed in a file) and a dry-run mode that writes nothing; with a subset, no other source is fetched. A forced option fetches the chosen sources even if not yet due.
- **FR-006**: Both passes MUST run from the deployment as scheduled jobs every 10 minutes in the dev and prod environments, replacing always-on workers; the deployment definition MUST declare them without any secret value.
- **FR-007**: The variables the jobs need MUST be named and documented in the repo's required-variable list and example files: database address, secret key, polite-polling contact address, and an optional user agent. Values are set by hand in each service.
- **FR-008**: Each pass MUST record a run (what it saw, wrote, and any error), and an unexpected failure MUST be recorded in the pipeline error log and make the job exit with failure.
- **FR-009**: One failing source MUST NOT stop other sources in the same pass, and a per-source failure MUST NOT make the job exit with failure; only an unexpected crash does.
- **FR-010**: Polling stays polite: identifiable user agent including the contact address, per-source schedule and backoff honoured, conditional requests used. The 10-minute tick is the scheduler's resolution, not each source's polling interval.
- **FR-011**: The implementation plan and any docs that say feeds are polled every 5 minutes MUST be updated to say the scheduler ticks every 10 minutes.
- **FR-012**: The feature MUST NOT change the shared data contract, migrations or another feature's files. If it needs a database function that does not exist (for example a leased claim for the enrichment queue, or an insert that ignores duplicates), it MUST work with the current contract and request the change through the coordinator.
- **FR-013**: Tests for the passes MUST run against saved fixtures and a fake or local database, never live sites; the real run against live sites is a manual check by Chris.
- **FR-014**: The ingest and enrichment passes MUST be separate entry points (one per scheduled job); the manual run MUST also offer one convenience command that runs ingest then enrichment once.

### Key Entities *(include if feature involves data)*

- **Source (feed)**: a news site feed or sitemap with its own polling schedule, backoff state and lease; the unit the ingest pass claims.
- **Item**: a stored news link with title, published time and optional description and image.
- **Enrichment queue entry**: a request to fetch a missing description or image for one item; at most one per item and kind.
- **Run record**: a record of one pass with counts and status, plus per-source fetch records.
- **Pipeline error**: a recorded unexpected failure, grouped by fingerprint.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Chris can run one real ingest on three chosen test sources and see their new items in the dev database within 5 minutes of starting the command, with no manual database editing.
- **SC-002**: Running the same pass twice in a row creates zero duplicate items and zero duplicate queue entries.
- **SC-003**: 100% of stored items lacking a description or image have exactly one queue entry after a pass; 0% of complete items have one.
- **SC-004**: After deployment, each environment shows a successful ingest run and a successful enrichment run at least every 15 minutes with no one touching it.
- **SC-005**: A failing source never prevents the other sources in a pass from completing.
- **SC-006**: No secret value appears in the repository, the deployment definition, logs or pull request text.

## Assumptions

- Spec 009 (worker-core) and spec 010 (news fetchers) are merged; spec 012 (enrichment, PR #15) and spec 011 (source admin and seed, PR #16) are expected to merge before this feature is implemented. This spec is written to be approved now; planning waits for Chris's approval.
- The dev database already holds, or will hold after spec 011, a few news sources Chris can name as test sources; this feature does not create sources.
- Chris decided (Dec 9) that workers run as Render cron jobs every 10 minutes, not always-on.
- A Render cron job runs one process to completion per tick; a pass must therefore finish well inside the tick and be safe to overlap.
- Gmail and newsletter ingestion, Bluesky, and any UI are out of scope.
- Everything ingested is kept; no retention is applied (constitution VIII).
- A sibling thread may add a leased claim for the enrichment queue and an insert-ignore function through a contract change. This feature works without them and adopts them if they have merged before planning.
- Render service names follow the existing blueprint convention `<worker>-dev` and `<worker>-prod`; creating the services in Render and setting their secrets is done by Chris by hand.
