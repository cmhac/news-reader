# Feature Specification: Source admin and seed list

**Feature Branch**: `011-source-admin-seed`

**Created**: 2026-12-09

**Status**: Draft

**UI impact**: none

**Input**: User description: "Source admin and seed list (phase 1). A local-only admin tool, run with uv, that manages the catalogue of news sources and their feeds, plus a reviewed seed list of the first sources."

## Clarifications

### Session 2026-12-09

Chris was asleep and authorized the full Spec Kit flow unattended. Questions were answered by the agent using defaults from the implementation plan and project memory; Chris reviews them with the pull request.

- Q: How does the operator reach the catalogue? → A: A command-line tool run locally with `uv`, using the data store's service credential from the operator's own environment (never the repo). No hosted admin, no web UI (plan: "source admin runs locally with uv").
- Q: Which feed kinds can be added? → A: `rss`, `atom` and `sitemap` (Google News sitemap). The contract's `api` kind is not handled here; adding one is rejected with a clear message (Commercial APIs were dropped Dec 7).
- Q: Does removing a source delete its items? → A: Removing a source deletes the source, its feeds and (by the contract's cascade) its items, only after an explicit confirmation naming how many items go. Deactivating is the safe default and keeps everything. Chris decided no retention period in v0, so nothing is ever expired automatically.
- Q: How does the seed import treat existing rows? → A: Idempotent upsert keyed by source slug and by (source, feed URL). Re-running changes nothing. A seed entry never deletes catalogue rows that are not in the file, and never overwrites poll state (etag, last success, failures).
- Q: What does "verified" mean for a seed feed? → A: A feed is `verified` only if validation succeeded on a recorded date by a third party or by this tool; every other feed is `unverified`. Research on Dec 7 could not reach several hosts from the cloud sandbox, so most feeds ship as `unverified` with the evidence we have noted, and the tool's `verify` command lets Chris upgrade them from his own network.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Load the first sources from a reviewed seed list (Priority: P1)

Chris wants the news fetchers to have something to poll. A version-controlled seed file lists the first outlets (about 25 paywalled US outlets researched on Dec 7), each with a preferred sitemap feed and RSS fallbacks. He runs one command and the catalogue is filled; running it again changes nothing.

**Why this priority**: Without sources the whole pipeline has nothing to fetch. This is the smallest slice that unblocks the fetchers.

**Independent Test**: Import the seed file into an empty fake catalogue and count rows; import again and confirm zero changes; import with one entry broken and confirm nothing is written.

**Acceptance Scenarios**:

1. **Given** an empty catalogue, **When** Chris imports the seed file, **Then** every outlet appears as a source with its feeds, all active, each feed polling every 5 minutes, and a summary lists what was added.
2. **Given** a catalogue already seeded, **When** he imports again, **Then** the summary reports no changes and no poll history (last success, failures, conditional-request markers) is altered.
3. **Given** a seed file with an invalid entry (bad URL, unknown feed kind, duplicate slug), **When** he imports, **Then** the tool refuses the whole file, names each problem with its line or entry, and writes nothing.
4. **Given** a catalogue row not present in the seed file, **When** he imports, **Then** that row is left untouched.

---

### User Story 2 - Add a source safely (Priority: P1)

Chris finds a new outlet. He asks the tool to check a candidate feed URL first: it fetches once, politely, reports whether it parses and whether entries have link, title and date, and how fresh it is. If good, he adds the source with one or more feeds.

**Why this priority**: It is the ongoing process for growing the source list that the plan promised ("a process to add sources later").

**Independent Test**: Run validate and add against saved fixture responses (RSS, Atom, news sitemap, a broken file, a feed missing dates) and a fake catalogue.

**Acceptance Scenarios**:

1. **Given** a URL serving a valid RSS feed, **When** Chris validates it, **Then** the report shows kind `rss`, entry count, newest and oldest entry times and "OK".
2. **Given** a news sitemap whose dates have no time of day (as Newsday's), **When** validated, **Then** the report succeeds but warns that times are missing.
3. **Given** a URL that returns an error, blocks the request, or is not a feed, **When** validated, **Then** the report says which, with the HTTP status or parse error, and exits non-zero.
4. **Given** a good feed, **When** Chris adds a source with it, **Then** the source and feed are created active, the slug and domain are derived or checked, and a duplicate slug or feed URL is refused.
5. **Given** several feeds for one outlet, **When** added together, **Then** all are created under the one source, and the tool recommends the sitemap as primary when both exist.

---

### User Story 3 - See how sources and feeds are doing (Priority: P2)

Chris lists sources and inspects one to see each feed's kind, URL, active state, last success, last item time, consecutive failures and next poll time, so he can spot feeds that are failing and replace them.

**Why this priority**: Decided policy is that feeds failing from the poller get dropped or replaced; he needs to see that.

**Independent Test**: Populate a fake catalogue with healthy, stale and failing feeds and check the list and inspect output and the `--failing` filter.

**Acceptance Scenarios**:

1. **Given** a catalogue, **When** he lists sources, **Then** each shows name, slug, domain, paywalled flag, active state and its feed count.
2. **Given** a source, **When** he inspects it, **Then** every feed shows kind, URL, active, last success, last item, consecutive failures and next poll.
3. **Given** feeds with failures, **When** he lists with the failing filter, **Then** only feeds with one or more consecutive failures appear, worst first.
4. **Given** machine-readable output is requested, **When** listing, **Then** the same data is printed as JSON.

---

### User Story 4 - Change, pause and remove sources (Priority: P2)

Chris edits a source's name, homepage or paywalled flag, adds, replaces or removes a feed, pauses or resumes a source or single feed, and removes a source entirely only after confirmation.

**Why this priority**: Needed for upkeep once feeds break or outlets change, but the catalogue is useful without it.

**Independent Test**: Run each command against a fake catalogue and check resulting state and refusal paths.

**Acceptance Scenarios**:

1. **Given** an active source, **When** he deactivates it, **Then** it and its feeds stop being eligible for polling and all stored items remain; reactivating restores that.
2. **Given** a source, **When** he removes it without confirming, **Then** nothing is deleted and the tool states how many feeds and items would be deleted.
3. **Given** the confirmation, **When** he removes it, **Then** the source and everything under it are deleted.
4. **Given** a feed URL being replaced, **When** he swaps it, **Then** the new URL is validated first and poll state of the old one is not carried over.

---

### User Story 5 - Keep the seed file and catalogue in step (Priority: P3)

Chris exports the live catalogue back to the seed file format so manual changes can be reviewed and committed.

**Why this priority**: Convenience; keeps the version-controlled list the reference.

**Independent Test**: Seed a fake catalogue, export, and diff against the seed file: identical apart from ordering rules; export then import is a no-op.

**Acceptance Scenarios**:

1. **Given** a catalogue, **When** he exports, **Then** a seed-format file is written with stable ordering, no poll state and no credentials.
2. **Given** that exported file, **When** imported into the same catalogue, **Then** nothing changes.

---

### Edge Cases

- A feed host blocks the tool (403/429, or known to work only from a residential network): the report says so and the seed entry keeps a note; the tool never retries aggressively or evades blocks.
- A response is very large or never ends: validation stops at a size and time limit and reports it.
- The service credential is missing or wrong: the tool stops before any command that touches the catalogue and says which environment variable to set, without printing it.
- Two operators or a poller write at the same time: operations are single upserts or deletes, so a conflict is reported rather than silently overwritten.
- A source's slug or domain changes: slug is immutable once created; domain edits are allowed with a warning.
- A feed entry contains article body text: the validator reads only link, title and date and discards the rest; nothing is stored.
- A seed entry marked discontinued (Barron's feed): imported inactive, with its note.
- Re-adding a removed source by the same slug: allowed; it is new.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The tool MUST run locally from the command line through `uv`, and MUST NOT run in or be deployed to any hosted environment.
- **FR-002**: The tool MUST read its data-store credential only from the operator's environment, MUST refuse to run catalogue commands without it, and MUST NOT print, log or write it.
- **FR-003**: The tool MUST validate every source and feed against the shared data contract before writing, and MUST NOT define its own copy of those shapes.
- **FR-004**: The tool MUST support feed kinds `rss`, `atom` and `sitemap`, and MUST reject `api` and anything else.
- **FR-005**: The tool MUST validate a candidate feed URL by one polite fetch (identifiable user agent, timeout, size limit, no retries within a run), and report kind, entry count, newest and oldest entry times, missing fields, and whether dates include a time.
- **FR-006**: Validation MUST require link, title and publication date on every sampled entry; entries lacking any of them MUST be counted and reported, and a feed with none valid MUST fail.
- **FR-007**: Validation and all other commands MUST NOT store article text or full-page content anywhere.
- **FR-008**: The tool MUST add a source with one or more feeds, creating all rows or none, refusing duplicate slugs and duplicate feed URLs for a source.
- **FR-009**: New feeds MUST default to active with a 300-second poll interval, overridable per feed within the contract minimum.
- **FR-010**: The tool MUST list sources and inspect one source with per-feed health (active, last success, last item, consecutive failures, next poll), with a failing-only filter and a JSON output option.
- **FR-011**: The tool MUST edit a source's name, homepage, domain and paywalled flag, and add, replace or remove its feeds; a slug MUST NOT change after creation.
- **FR-012**: The tool MUST deactivate and reactivate a source or a single feed without deleting data.
- **FR-013**: Removing a source MUST require explicit confirmation after showing the number of feeds and items that will be deleted; without it nothing is deleted.
- **FR-014**: The tool MUST import a version-controlled seed file idempotently: upsert by source slug and by (source, feed URL); never delete rows absent from the file; never overwrite poll state.
- **FR-015**: Import MUST validate the whole file first and write nothing if any entry is invalid, reporting every problem.
- **FR-016**: Import MUST support a dry-run that reports additions and changes without writing.
- **FR-017**: The tool MUST export the catalogue to the seed file format with stable ordering and without poll state or credentials, such that export followed by import changes nothing.
- **FR-018**: The seed file MUST list each outlet from the Dec 7 research with slug, name, homepage, domain, paywalled flag and its feeds in preference order (sitemap first, RSS fallbacks), plus per-feed `verified` (with a date) or `unverified` status, and a note recording known caveats and evidence.
- **FR-019**: Seed feeds not independently confirmed live MUST be marked unverified; none may be marked verified without a dated check.
- **FR-020**: The tool MUST provide a verify command that validates the feeds in the seed file (or catalogue) and reports, without writing, which would change status; an option writes the new status and date back to the seed file.
- **FR-021**: The seed file MUST record known caveats: WaPo uses `feeds.washingtonpost.com` section feeds because `/arcio/rss/` is dead; Miami Herald RSS works only from a residential network; Newsday sitemap dates lack times; Barron's is discontinued; WSJ, Barron's and Star Tribune robots.txt disallow all bots and are polled by Chris's decision for the private build.
- **FR-022**: Every command MUST exit non-zero on failure with a message saying what failed and how to fix it.
- **FR-023**: Tests MUST use saved fixtures and a fake in-memory catalogue only; no test contacts a live site or the real data store.

### Key Entities

- **Source**: an outlet (slug, name, homepage, domain, paywalled flag, active) as defined by the shared contract.
- **Feed**: one URL of a kind (`rss`, `atom`, `sitemap`) belonging to a source, with poll interval, active flag and poll state owned by the poller.
- **Seed file**: the version-controlled list of sources and feeds, each feed carrying verification status, date and notes (catalogue data plus review metadata that is not stored in the database).
- **Validation report**: the output of checking one candidate feed; never stored.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Chris can fill an empty catalogue with the full seed list in one command, in under 1 minute, and a second run reports zero changes.
- **SC-002**: Chris can check and add a new outlet with a working feed in under 2 minutes using two commands.
- **SC-003**: 100% of seed feeds carry an explicit verified or unverified status, and every unverified feed has a note saying why.
- **SC-004**: Importing an invalid seed file writes nothing and lists every problem in a single run.
- **SC-005**: Chris can identify every failing feed from one command.
- **SC-006**: Test coverage meets the repository floor (90%) and 100% of new and changed lines, with no test touching a live site or real credentials.

## Assumptions

- Chris is the only operator; there is no multi-user access control beyond holding the credential.
- The shared data contract (spec 007) is merged and already defines sources and feeds, including the one-source-many-feeds relation and the poll-state fields the poller maintains.
- The fetchers (spec 010) own polling and poll state; this tool never polls on a schedule.
- The seed list is built from project research of Dec 7; hosts that could not be reached from the cloud sandbox stay unverified until Chris runs verify from his own network.
- Legal and terms review of polling is deferred until going live (decided Dec 7).
- Sources are global (shared by all readers); per-reader subscriptions are out of scope.
- A contract change (for example a verified or notes column) is not needed: review metadata lives only in the seed file. If one proves needed, it goes through the coordinator.

## Out of Scope

The polling worker (010), worker-core (009), enrichment (012), newsletter or Bluesky sources, any UI, hosted admin, and commercial news APIs.
