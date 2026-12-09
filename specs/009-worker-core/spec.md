# Feature Specification: Worker core

**Feature Branch**: `009-worker-core`

**Created**: 2026-12-09

**Status**: Draft

**UI impact**: none

**Input**: User description: "worker-core: the shared Python library (packages/worker-core) that every worker (news, Gmail, Bluesky) builds on. Fills in the interfaces from the data contract: database access, the claim loop, backoff and scheduling, run logging, the error handler with fingerprinting, dedupe and a capped Claude Code routine fire, a one-shot batch runner that also works as a loop, and a polite HTTP helper. Nothing platform-specific. Public interfaces stay stable for the sibling features news-fetchers (010), source-admin (011) and enrichment (012)."

## Overview

The news, Gmail and Bluesky workers all do the same chores around their platform-specific work: find which feeds or accounts are due, take them so two copies of the worker never fetch the same one, fetch politely, store what is new, remember how it went, back off when something keeps failing, and report failures so they get fixed. This feature builds those chores once, in `packages/worker-core`, so each worker only supplies what is platform-specific: how to fetch and parse its own source.

The data contract (spec 007) already fixed the shapes and the worker interfaces (`FetchTarget`, `FetchResult`, `Fetcher`, `RunLogger`, `ErrorHandler`) and the database functions that claim due work. This feature fills in the behaviour behind them. It adds no tables and changes no contract shape.

There is no screen. The people who use it are the developers (and agents) of the sibling features that build on it, and Chris, who reads the run history and the failure reports it produces. Per the plan, the workers will probably run as scheduled one-shot batch jobs (every 5 to 10 minutes) rather than always-on processes, so the library must support both, with the same code path.

## Clarifications

### Session 2026-12-09

Answered unattended by the building agent with defaults consistent with the plan; Chris reviews in the morning (see the pull request description).

- Q: Do workers run always-on or as scheduled batch jobs? → A: The library provides one batch pass (claim, fetch, store, log, exit). A long-running loop is that same pass repeated with a sleep, so both deployment styles use identical code. Which one ships is decided later by the scheduler feature and Chris.
- Q: Should the error handler fire the Claude Code routine directly in v0? → A: Built and tested, but off by default behind a configuration switch, as the plan says ("direct firing off until dedupe settled"). With it off, errors are still recorded and deduped, and the hourly grouping routine picks them up.
- Q: What does "worker has gone an hour without a successful run" mean? → A: No `worker_runs` row for that service with status `success` and a finish time in the last 60 minutes.
- Q: How are the "5 fires an hour" counted? → A: From `pipeline_errors.last_fired_at` values in the last 60 minutes, across all fingerprints, so the cap holds even across separate batch processes.
- Q: What does a failed single feed do to the run? → A: It is logged as a feed run with status `error`, increments that feed's failure count and backs it off, and does not fail the batch. The batch fails only on whole-run problems (cannot reach the database, a crash outside any one feed).
- Q: How does the library recognise an item it already stored? → A: By the contract's existing uniqueness rules (news: source plus external id; newsletter: reader plus external id; Bluesky: external id). Inserts ignore conflicts, so first-seen time of an existing item never changes.
- Q: How does the library reach the database: direct SQL connection or the Supabase REST API? → A: The Supabase REST API with the service role, because the claim and error functions are exposed as database functions, the key is the only secret needed, and it also works from Render cron jobs with no extra network setup. The choice sits behind one small storage interface so it can be swapped.
- Q: Does worker-core write Gmail newsletter bodies and images? → A: No. It stores items and run history only. The Gmail worker feature owns newsletter bodies and storage; it can reuse the pass runner and the error handler.
- Q: Should the library validate items against the schema before writing? → A: Yes. Items go through the existing conversion step, and an item that fails conversion is skipped, counted and reported, not written.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - A batch pass that does the chores (Priority: P1)

A worker author supplies a fetcher for their platform and calls one entry point. The library takes the due feeds, runs the fetcher on each with bounded parallelism, writes new items, records the outcome of every feed and of the whole run, and exits with a status a scheduler understands.

**Why this priority**: This is the heart of the feature. Without it no worker can run.

**Independent Test**: Seed a test database with three due feeds and one not yet due, run one pass with a fake fetcher that returns known items, and check that only the three were fetched, the items are stored once, run records exist, and the exit status is success.

**Acceptance Scenarios**:

1. **Given** feeds that are due and feeds that are not, **When** a pass runs, **Then** only due, active feeds are fetched, and each is taken ("leased") so that a second pass started at the same moment gets none of them.
2. **Given** a fetcher that returns items, **When** the pass stores them, **Then** each item is stored with its first-seen time and feed time, items already stored are not duplicated, and the run records how many were seen and how many were new.
3. **Given** a fetcher that reports "not modified", **When** the pass handles it, **Then** nothing is stored, the feed run is logged as not modified, and the feed's next poll is scheduled normally.
4. **Given** more due feeds than the concurrency limit, **When** the pass runs, **Then** no more than the limit are being fetched at any moment.
5. **Given** a pass that finishes, **When** the process exits, **Then** the exit status is zero if the run completed (even if some individual feeds failed) and non-zero if the run itself failed.

---

### User Story 2 - Failing feeds back off and recover (Priority: P1)

When a feed fails, the worker should retry later and less often the longer it keeps failing, never hammer a struggling publisher, and return to normal as soon as the feed works again.

**Why this priority**: Politeness to publishers is a constitution rule, and without backoff one dead feed would be retried every pass forever.

**Independent Test**: Run a fake fetcher that fails a feed repeatedly and check the sequence of next-poll times grows and is capped; make it succeed once and check the failure count resets and the normal interval returns.

**Acceptance Scenarios**:

1. **Given** a feed with a 5-minute interval that has failed once, **When** the next poll is scheduled, **Then** it is later than the normal interval, and each further consecutive failure delays it more, up to a fixed maximum.
2. **Given** a feed that has failed several times, **When** a fetch succeeds, **Then** its failure count returns to zero and its next poll is one normal interval away.
3. **Given** a publisher response that asks the worker to wait (a "retry after" header), **When** the next poll is scheduled, **Then** it is no earlier than the time the publisher asked for.
4. **Given** a feed that responded with fresh cache validators, **When** the result is saved, **Then** the stored ETag and Last-Modified are updated so the next request is conditional.

---

### User Story 3 - Every run and feed outcome is recorded (Priority: P2)

Chris, or an agent diagnosing a problem, can read what each worker run did and what happened to each feed on each run, without reading logs.

**Why this priority**: The health check, the error handler and the source-admin tool all read this history. It is not needed for fetching to work, but nothing can be diagnosed without it.

**Independent Test**: Run a pass with one success, one not-modified and one failing feed, then read the run records and check the totals and each feed's status, HTTP status, item counts and latency.

**Acceptance Scenarios**:

1. **Given** a pass starts, **When** it begins, **Then** a run record with status running exists before any feed is fetched, so a crash leaves a visible unfinished run.
2. **Given** each feed is finished, **When** it is recorded, **Then** its feed run holds status, HTTP status, item count, new-item count, latency and, on failure, a short error message.
3. **Given** the pass ends, **When** it is closed, **Then** the run record holds the final status, the finish time and the totals, and an error summary if it failed.
4. **Given** a previous run that was left running by a crash, **When** a new pass starts, **Then** it does not trust that run, and the stale run remains visible as unfinished (cleaning stale runs up is out of scope).

---

### User Story 4 - Failures are recorded, deduplicated and reported once (Priority: P2)

When something breaks, the error is stored once per distinct problem with a count, and a Claude Code fix run is started only for a problem that is new, or for a worker that has produced no successful run for an hour, never more than five times an hour.

**Why this priority**: This is the plan's "When a worker fails" section. It matters for operations but is not on the fetching path, and the firing itself ships switched off.

**Independent Test**: Feed the handler the same exception from different lines and values twice, and a different exception once, and check there are two stored errors with the right counts; with firing switched on and a fake routine endpoint, check how many fires occur.

**Acceptance Scenarios**:

1. **Given** the same kind of failure raised twice with different message values or different line numbers, **When** both are handled, **Then** they share one fingerprint, the stored count is 2, and the last-seen time is updated.
2. **Given** a failure in a different place of our code, **When** it is handled, **Then** it gets a different fingerprint and a separate record.
3. **Given** firing is switched on and a never-seen fingerprint, **When** it is handled, **Then** the routine is fired once with the trimmed traceback (never more than the endpoint's text limit), and the fire time is recorded.
4. **Given** firing is switched on and a known fingerprint, **When** its service has had a successful run in the last hour, **Then** nothing is fired.
5. **Given** firing is switched on and a known fingerprint, **When** its service has had no successful run in the last hour, **Then** the routine is fired.
6. **Given** five fires in the last hour, **When** a new fingerprint arrives, **Then** nothing is fired and the error is left for the hourly grouping routine.
7. **Given** the routine endpoint is down or returns an error, **When** the handler tries to fire, **Then** the failure is swallowed and logged without the credentials, the error record is still stored, and no exception escapes to the worker.
8. **Given** firing is switched off (the default) or its credentials are not set, **When** any error is handled, **Then** the error is recorded and deduped and nothing is sent.
9. **Given** any log line, stored message or traceback, **When** it is written, **Then** it never contains the routine URL or token.

---

### User Story 5 - Polite HTTP for fetcher authors (Priority: P2)

A fetcher author gets an HTTP helper that already identifies the worker, sends conditional requests, spaces out requests to the same host, and honours "retry after", so the fetchers cannot be impolite by accident.

**Why this priority**: The sibling fetcher feature needs it, and politeness is a constitution rule (VIII).

**Independent Test**: Against a local fake server, request the same host many times and check the minimum spacing; send a conditional request and check a 304 maps to "not modified".

**Acceptance Scenarios**:

1. **Given** any request, **When** it is sent, **Then** it carries an identifiable user agent naming the app and a contact address supplied by configuration.
2. **Given** stored validators for a target, **When** it is requested, **Then** the request is conditional, and a 304 response becomes a "not modified" result with no body read.
3. **Given** many due targets on one host, **When** they are fetched, **Then** requests to that host are spaced by at least the configured minimum, while other hosts proceed in parallel.
4. **Given** a response with 429 or 503 and a "retry after", **When** it is handled, **Then** the wait is reported to the scheduler so backoff honours it.
5. **Given** a slow or hung server, **When** the timeout passes, **Then** the request is abandoned and reported as a timed-out feed run, not left hanging the pass.

---

### User Story 6 - Runs as a loop or as a scheduled job (Priority: P3)

The same worker code runs as a one-shot job under a scheduler (start, do one pass, exit) or as a long-running process that repeats the pass, chosen by how it is started.

**Why this priority**: The deployment choice is not final, so both must work; neither is needed to prove the pass itself.

**Independent Test**: Start the runner in one-shot mode and check it exits after one pass; start it in loop mode with a short interval, stop it with a termination signal after two passes, and check the pass in progress finished cleanly before exit.

**Acceptance Scenarios**:

1. **Given** one-shot mode, **When** the pass completes, **Then** the process exits with the pass's status.
2. **Given** loop mode, **When** a pass completes, **Then** the runner waits the configured interval and starts another, and an unexpected error in one pass is handled and does not end the loop.
3. **Given** a termination signal during a pass, **When** it arrives, **Then** the pass stops taking new feeds, finishes the ones in flight, closes its run record and exits.
4. **Given** missing or invalid configuration (database address, service key), **When** the runner starts, **Then** it fails fast with a message naming the missing variable but not any secret value.

---

### Edge Cases

- A fetcher raises an exception for one feed: that feed is logged as an error and backed off, other feeds in the pass continue, and the exception goes to the error handler.
- A fetcher returns an item that fails conversion (missing required field): the item is skipped and counted, the feed run still succeeds if the rest is fine, and the skip count appears in the feed's error message field only when nothing else is wrong.
- The database is unreachable at the start: the pass fails fast with a non-zero exit and tries to report the error (the report may itself fail without hiding the original error).
- The database becomes unreachable mid-pass: in-flight results that cannot be stored are lost, the feeds stay leased until their lease expires, then become due again, so nothing is lost permanently.
- A worker is killed after leasing feeds: the lease expires on its own, and the feeds become due again with no manual cleanup.
- Two workers start together: SKIP LOCKED leasing ensures each feed goes to exactly one.
- The same item arrives twice in one batch or across passes: stored once.
- Traceback longer than the stored or endpoint limit: truncated to the limit, keeping the end of the trace.
- Exceptions raised by third-party code with no frame from our code: the fingerprint falls back to the innermost frame of any code, never fails.
- Clock skew between the worker and the database: "due" decisions use the database's clock (the claim functions). The "last hour" fire cap and stale-service checks compare timestamps the workers themselves write, so they use the worker clock consistently; a skew of a few seconds only shifts the hour boundary slightly.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The library MUST provide one batch pass that claims due work, fetches it, stores new items, logs results and returns a status, and every worker MUST be able to use it by supplying only a fetcher and its platform name.
- **FR-002**: The pass MUST claim work only through the database's claim functions for feeds and Bluesky follows, so work is leased and never shared between concurrent workers.
- **FR-003**: The pass MUST limit simultaneous fetches to a configurable maximum, and limit the claim batch size to a configurable maximum.
- **FR-004**: The library MUST convert each raw item with the existing conversion step before writing, skip and count items that fail it, and write items so that re-seeing an item does not duplicate it or change its first-seen time.
- **FR-005**: The library MUST store the ETag and Last-Modified returned by a fetch against the feed, and supply them on the next fetch.
- **FR-006**: The library MUST compute the next poll time from the feed's interval on success, and from exponential backoff with a fixed cap and random spread on consecutive failures, and MUST honour a publisher's "retry after" as a minimum.
- **FR-007**: The library MUST reset a feed's failure count on success and increment it on failure, and MUST record the last success time and last item time.
- **FR-008**: The library MUST implement the run logger so that every pass creates a run record before fetching, every feed attempt creates a feed-run record with status, HTTP status, counts, latency and error message, and every pass closes its run record with status, totals and an error summary on failure.
- **FR-009**: The library MUST implement the error handler so that every handled error is stored by fingerprint, repeated fingerprints increase the count and last-seen time, and a fixed error that returns is reopened.
- **FR-010**: The fingerprint MUST be derived from the service, the exception type and the top frame of this repository's own code (file path relative to the repository and function name), excluding line numbers and message values, so that the same bug always gives the same fingerprint.
- **FR-011**: When firing is enabled and configured, the error handler MUST fire the Claude Code routine with the trimmed traceback only for a never-seen fingerprint or when the service has had no successful run in the last hour, MUST never fire more than 5 times in any hour counted across all workers, and MUST record each fire.
- **FR-012**: Firing MUST be off by default and MUST be switched on only by explicit configuration; with it off or unconfigured, no network call to the routine is made.
- **FR-013**: The error handler MUST NOT raise to its caller; a failure while handling an error (database down, endpoint down) is logged without secrets and the original error is preserved.
- **FR-014**: The routine URL and token MUST be read only from the environment variables `CLAUDE_ROUTINE_URL` and `CLAUDE_ROUTINE_TOKEN`, and MUST never appear in logs, stored messages, tracebacks, exceptions or test output.
- **FR-015**: The library MUST provide an HTTP helper that sends an identifiable user agent, makes conditional requests from stored validators, treats 304 as not modified, applies a per-request timeout, enforces a minimum spacing per host, exposes any "retry after" it receives, follows a bounded number of redirects, and refuses response bodies above a size cap.
- **FR-016**: The library MUST provide a runner with a one-shot mode and a loop mode over the same pass, graceful shutdown on termination signals, and exit codes that distinguish success from failure.
- **FR-017**: The library MUST read all configuration (database address, service key, concurrency, batch size, lease length, intervals, user agent contact, firing switch) from the environment, validate it at start, and name any missing variable without printing values.
- **FR-018**: The public interfaces defined in the data contract (`interfaces.py`) MUST NOT change; additions are made in new modules and exported alongside, and the contract guard MUST stay green.
- **FR-019**: The library MUST define no table, column or data shape of its own, and MUST import every shape from the contract package.
- **FR-020**: The library MUST contain nothing specific to news, Gmail or Bluesky beyond selecting which claim function to use for a given target kind.
- **FR-021**: The library MUST provide in-memory fakes of the database access, the HTTP helper and the routine endpoint, in a documented test-support module, so sibling features can test their fetchers and workers without a database or network.
- **FR-022**: Nothing in the library MUST delete or expire stored items; v0 has no retention period.

### Key Entities

- **Batch pass**: One claim-fetch-store-log cycle for one service. Has a status, totals and a list of feed attempts.
- **Claimed target**: A feed or follow taken for this pass, with its leased time and stored cache validators.
- **Run record** and **feed-run record**: The stored history of a pass and of each feed attempt within it (existing contract tables).
- **Pipeline error**: A deduplicated failure with a fingerprint, count, first and last seen, last fire time and triage status (existing contract table).
- **Worker settings**: The validated environment configuration of a worker process.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A new worker for any platform can be written by supplying a fetcher and a name, with no scheduling, leasing, backoff, run-logging or error-reporting code of its own.
- **SC-002**: Two passes started at the same moment over 1,000 due feeds fetch every feed exactly once in total, with no feed taken twice.
- **SC-003**: A feed with a 5-minute interval that fails continuously is fetched at most 10 times in its first 24 hours, and at most once per backoff cap (6 hours) once the cap is reached.
- **SC-004**: Handling 1,000 repeats of the same failure leaves exactly one stored error with a count of 1,000 and causes at most one routine fire.
- **SC-005**: In a simulated crash loop of 100 distinct new failures within an hour, exactly 5 routine fires are made.
- **SC-006**: No test, log capture or stored record in the whole suite contains the routine URL or token.
- **SC-007**: The sibling features 010, 011 and 012 build against this library with no change to the contract interfaces, and the contract guard stays green.
- **SC-008**: Every public function has tests written before the code, coverage stays at or above the package floor and covers 100% of new lines, and no test touches a live site or the real routine endpoint.
- **SC-009**: A one-shot pass over an empty queue starts, finds nothing and exits in under 5 seconds.

## Assumptions

- The database, its tables and its claim and error functions are exactly as the merged data contract defines them; the library calls them and does not alter them. If a needed function or column is missing (for example a way to record a fire time), the feature asks the coordinator for a contract change instead of making one, and meanwhile uses the service role's ordinary table access where the contract allows it.
- Workers connect with the service role, so row-level security does not apply to them; the key is supplied by the environment and never stored.
- The user-agent contact address comes from configuration; no personal address is hard-coded.
- Async Python is used, matching the existing `async` interfaces.
- The Claude Code routine endpoint is experimental and may change; the firing code is isolated behind one small function so it is easy to replace.
- Deployment (Render service or cron job, schedule, environment groups) is out of scope; the scheduler feature wires the runner into Render.
- Enrichment (feature 012) uses the pass runner with its own claim step; if it needs a claim function this feature does not provide, it requests it through the coordinator.
- The hourly grouping routine that triages the stored errors is out of scope.
- Enqueueing enrichment work for new items is out of scope; the pass offers an `after_store` callback that the enrichment feature (012) can use.
