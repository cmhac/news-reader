# Feature Specification: Data contract

**Feature Branch**: `007-data-contract`

**Created**: 2026-12-08

**Status**: Draft

**UI impact**: none

**Input**: User description: "data-contract: the shared data contract for the whole news reader app, all three platforms (news, newsletter, bluesky) including the phase 2 tables, defined up front. Works in supabase/migrations, packages/contracts and the packages/worker-core interfaces. JSON Schemas are the single source of truth; types are generated, never hand-written; drift, fixtures and database-matches-schema checks; versioned schemas; reader-owned tables protected by row-level security; per-reader feed view; worker-core skeleton with the fetcher, raw-item, run-logging and error-handler signatures."

## Overview

Every part of the news reader (the news, Gmail and Bluesky workers, the web, iOS, Android and desktop clients, and the admin command) reads and writes the same few shapes of data: outlets, feeds, items, newsletters, Bluesky posts, and each reader's own settings and state. If each part defines those shapes for itself, they drift apart and the first sign is a broken feed.

This feature defines all of them once, up front, for all three platforms, including the phase 2 Gmail and Bluesky tables, so that later features code against a fixed contract and file a contract change only for real surprises. The plan's "Locked shared schema" section is the source for what is in it. Constitution principle V makes this contract the single source of truth: this feature is the only one allowed to edit it until a later explicit contract-change feature exists.

There is no screen in this feature. The people who use it are the features that build on it (the news worker, the Gmail worker, the Bluesky worker, worker-core, the client and the admin command), and Chris, who reviews it.

## Clarifications

### Session 2026-12-08

- Q: The spec stores newsletter HTML but the constitution says no stored article text. How do we square them? → A: Amend constitution principle VIII (version 1.2.0) in this feature's pull request: the ban covers publisher articles; a reader's own newsletter mail is stored, private to that reader and deleted on disconnect.
- Q: What is the enrichment queue for? → A: Resolved from the approved plan, not asked: Open Graph description and image backfill with per-domain rate limiting, retry and backoff fields.
- Q: Should newsletters expire after 90 days like other items? → A: No item expires in v0. Chris: retention may be added later for cost saving only. Newsletters rejected as not relevant are deleted immediately; non-newsletter emails are never stored.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - One definition of every shape (Priority: P1)

A developer building a worker or a client needs the exact shape of a source, a feed, an item, a newsletter and a Bluesky post, in both TypeScript and Python, without writing any of them by hand.

**Why this priority**: Nothing else can start until the shapes exist. Every other story depends on them.

**Independent Test**: Read the schemas, regenerate the TypeScript and Python types from them, and confirm the committed generated files are identical to the regenerated ones.

**Acceptance Scenarios**:

1. **Given** the contract package, **When** a developer looks for the shape of an item, **Then** there is one schema for it, carrying a version, and the TypeScript and Python types for it exist only as generated files.
2. **Given** a change to a schema without regenerating, **When** the checks run, **Then** they fail and say which generated file is out of date and how to regenerate it.
3. **Given** hand-written code that declares its own copy of a contract type in either language, **When** the checks run, **Then** they fail and name the duplicate.

---

### User Story 2 - Both languages agree on what is valid (Priority: P1)

The Python workers and the TypeScript clients must accept and reject exactly the same data, so a worker never writes something a client cannot read.

**Why this priority**: A disagreement between the two languages would corrupt the feed silently, and it is the most expensive failure to find late.

**Independent Test**: Run the shared fixtures through both validators and compare the results.

**Acceptance Scenarios**:

1. **Given** a folder of example documents marked valid and invalid, **When** the Python models and the TypeScript validator each check every document, **Then** both accept every valid one and reject every invalid one, in the same check run.
2. **Given** a new fixture that one language accepts and the other rejects, **When** the checks run, **Then** they fail and name the fixture.
3. **Given** the fixtures, **Then** there is at least one valid and one invalid example for every shape, and valid examples for news, newsletter and Bluesky items.

---

### User Story 3 - A database that enforces the contract (Priority: P1)

The database holds every table for all three platforms. A reader can only ever see and change their own data, and the shared catalogue and shared news items can be read by every signed-in reader but written only by the workers and the admin command.

**Why this priority**: Privacy between readers and the integrity of the shared catalogue are product rules, and the database is where they are enforced.

**Independent Test**: Apply the migrations to a fresh local database, then run database tests that sign in as two different readers, as a worker and as an anonymous visitor, and try to read and write each table.

**Acceptance Scenarios**:

1. **Given** two readers, **When** one tries to read or change the other's read state, settings, followed outlets, Gmail account, newsletter senders, Bluesky accounts or follows, newsletter items or newsletter bodies, **Then** the database returns nothing and changes nothing.
2. **Given** any signed-in reader, **When** they read the outlet catalogue and the shared news items, **Then** they can, and when they try to write them, **Then** the database refuses.
3. **Given** an anonymous visitor, **When** they try to read any table or the feed view, **Then** the database refuses.
4. **Given** a reader's Google token, **When** it is stored, **Then** the refresh token is encrypted with a key held in the database's vault, no plain-text copy exists, and no reader-facing role can read the token back.
5. **Given** the item schema and the items table, **When** the schema-matches-database check runs, **Then** it fails if a column and a schema field disagree on name, type or whether it may be empty.

---

### User Story 4 - A per-reader feed, newest first (Priority: P1)

A reader's feed is one list: items from the outlets they follow, their own newsletters and posts from the Bluesky accounts they selected, newest first, with their read state attached.

**Why this priority**: This is the product. The feed rules (one sort key, no ranking, no resurfacing) must be decided in the contract so every client shows the same order.

**Independent Test**: Seed one reader with followed outlets, a newsletter and a Bluesky account, seed a second reader with different ones, and read the feed view as each.

**Acceptance Scenarios**:

1. **Given** items from three platforms, **When** a reader reads their feed, **Then** they see only items from outlets they follow, their own newsletters and posts from accounts they selected, sorted by the single feed time, newest first.
2. **Given** an item with no publish time, **Then** its feed time is the moment it was first seen. **Given** an item with a publish time in the future, or later than when it was first seen, **Then** its feed time is no later than first-seen, so it cannot jump the queue.
3. **Given** an article that is updated after it was first seen, **Then** its place in the feed does not change.
4. **Given** a reader who has read an item, **Then** the feed shows it as read for that reader and unread for others.
5. **Given** any ingested item, **Then** it is kept indefinitely: nothing in the contract deletes an item because of its age.
6. **Given** a reader who rejects a sender as not a relevant newsletter, **Then** that sender's newsletter items, bodies and images for that reader are deleted immediately, and later mail from the sender is not stored.

---

### User Story 5 - Workers have a skeleton to build on (Priority: P2)

The worker-core feature, and then the news, Gmail and Bluesky workers, need agreed signatures for fetching, for the shape of a raw item before it becomes an item, for logging a run and for reporting an error, without any of the behaviour yet.

**Why this priority**: The behaviour belongs to worker-core, but its signatures must be fixed now so the three workers can be specified in parallel.

**Independent Test**: Import the skeleton, check that a trivial fetcher can be written against it, and that the type checker and tests accept it.

**Acceptance Scenarios**:

1. **Given** the skeleton, **When** a developer writes a fetcher that returns raw items, **Then** the type checker accepts it only if it follows the fetcher protocol.
2. **Given** a raw item, **When** it is converted for storage, **Then** it validates against the item schema, or the conversion reports why it does not.
3. **Given** the run-logging and error-handler signatures, **Then** their inputs and outputs match the run and error tables, so worker-core can fill them in without changing the contract.

---

### User Story 6 - Failures are recorded once and counted (Priority: P2)

When a worker fails, the failure is recorded under a fingerprint, so repeats raise a count instead of creating new rows, and a fixed error that returns is noticed.

**Why this priority**: The plan's "When a worker fails" section depends on this table, and it is cheaper to define it now than to migrate it later.

**Independent Test**: Insert the same failure twice and a different failure once, and read the table.

**Acceptance Scenarios**:

1. **Given** two failures from the same service with the same exception type and the same top frame of our own code, **Then** they share one fingerprint and one row, with a count of 2 and an updated last-seen time.
2. **Given** a row marked fixed with a linked pull request, **When** the same fingerprint appears again, **Then** the row is reopened rather than silently counted.
3. **Given** the table, **Then** it holds each row's triage status and pull request link, and no reader-facing role can read or write it.

---

### User Story 7 - The contract changes only on purpose (Priority: P2)

A developer or an agent working on another feature must not be able to change the contract by accident, and a deliberate breaking change must be visible.

**Why this priority**: Principle V of the constitution is non-negotiable, and the contract is the one thing every other feature relies on.

**Independent Test**: Change a schema in a throwaway branch without bumping its version, and again with a breaking change under the same version.

**Acceptance Scenarios**:

1. **Given** a schema with a version, **When** a pull request makes a breaking change without raising the version, **Then** a check fails.
2. **Given** a pull request from a feature other than this one or a later contract-change feature, **When** it edits the contract, the migrations or the worker-core interfaces, **Then** a check fails and points to the contract-change skill.

### Edge Cases

- A news item arrives with no publish time, or with a publish time in the future: its feed time is the first-seen time.
- The same story appears at several outlets: each is its own item; the feed does not merge them.
- A newsletter item or Bluesky item has no owning reader or no author handle: the database refuses it, because those fields are required for those platforms and must be empty for news.
- A Bluesky post kind other than original, quote or repost (such as a reply to someone else) reaches the table: it is refused. Replies are skipped before storage.
- A reader follows no outlets and has no newsletters or Bluesky accounts: the feed is an empty list, not an error.
- A reader is deleted: all of their owned rows, newsletters, bodies, stored images and token go with them.
- A reader disconnects Gmail: their newsletter items, bodies, images and token are removed; the rest of their account stays.
- Two workers claim the same due feed at once: only one gets it, and the other moves on to the next.
- A feed or Bluesky follow is never polled because its next-poll time is empty: it is treated as due now.
- A migration is added to a database that already has data: existing rows are preserved, and an already-applied migration is never edited or re-applied.
- A schema field is added to the item schema without a migration: the schema-matches-database check fails.
- A fixture is added that is valid for one platform's items but invalid for another's: the fixtures name which platform each is meant for.

## Requirements *(mandatory)*

### Functional Requirements

**Schemas and generated types**

- **FR-001**: The contract MUST define one JSON Schema for each shared shape: source, feed, item (for all three platforms), newsletter and Bluesky post, and for each other table's rows that a worker or client reads or writes.
- **FR-002**: Each schema MUST carry a version. A breaking change MUST raise it, and a check MUST fail when a breaking change keeps the same version.
- **FR-003**: TypeScript types and Python models MUST be generated from the schemas, with the generators pinned to exact versions (json-schema-to-typescript 16.0.0 and datamodel-code-generator 0.108.0), and the generated files committed.
- **FR-004**: A check MUST regenerate both sets and fail if either differs from what is committed, and MUST fail if hand-written code in either language redefines a contract type.
- **FR-005**: A shared folder of example documents, each labelled valid or invalid and with the platform it is for, MUST be checked by the Python models and the TypeScript validator in the same run, and the run MUST fail if the two disagree about any document.
- **FR-006**: A check MUST compare the items table, and the other contract tables' columns, with their schemas on name, type and nullability, and fail on any difference.
- **FR-007**: Only this feature, or a later explicit contract-change feature, MAY edit the schemas, the migrations or the worker-core interfaces. A check MUST fail a pull request from any other feature that does, and its message MUST point to the contract-change skill.

**Catalogue and items**

- **FR-008**: The catalogue (sources and feeds) MUST be readable by every signed-in reader and writable only by the news worker and the admin command. Feeds MUST hold a next-poll time and the conditional-request state the news worker keeps.
- **FR-009**: There MUST be one items table for all platforms. Each item MUST be tagged news, newsletter or bluesky, and carry a feed time, a publish time (may be empty), a first-seen time, the title, the link, the source it came from and the platform fields below.
- **FR-010**: The feed time MUST be the publish time, or the first-seen time when there is no publish time, and never later than the first-seen time. The database MUST enforce this, and it MUST NOT change when an item is later updated.
- **FR-011**: News items MUST be shared and readable by every signed-in reader. Newsletter items MUST belong to one reader and be readable only by that reader. Bluesky items MUST be readable by readers who have selected the followed account that produced them: the post's author, or the account that reposted it for a repost.
- **FR-012**: Platform fields MUST be required for their platform and empty for the others: the owning reader for newsletters; the author handle, the post kind (original, quote or repost), the embed and, for a repost, who reposted it, for Bluesky.
- **FR-013**: The items table MUST store metadata and links only, never article text (constitution VIII). The only stored body text is a newsletter's own mail, in the newsletter bodies table described below.
- **FR-013a**: This feature's pull request MUST amend constitution principle VIII, bumping the constitution to 1.2.0, so that it says: publisher articles are never stored; a reader's own newsletter mail (HTML and email images) may be stored, only for that reader, and is deleted on disconnect, on rejection of its sender, or on account deletion.
- **FR-014**: Ingested items MUST be kept indefinitely; there is no age-based retention in v0. The only deletions are: a reader rejecting a newsletter sender (all that sender's newsletter items, bodies and images for that reader, immediately), a reader disconnecting Gmail, and a reader being deleted (FR-019). A retention period may be added later, for cost saving only, by a contract-change feature.
- **FR-014a**: Mail that is not from a sender the reader has approved MUST never be stored. Only approved-sender newsletters become items, and non-newsletter email is never stored in any table.
- **FR-015**: Each newsletter item MUST have a newsletter body row holding the mail's raw HTML, readable only by the owning reader. Images attached to the email MUST be kept in private storage under the owning reader's own folder, readable only by that reader.

**Reader-owned tables**

- **FR-016**: These tables MUST exist, and row-level security MUST limit every row to its owning reader, for read and for write: reader_sources (which outlets a reader follows), reader_item_state (read state), reader_settings, google_tokens, gmail_accounts, newsletter_senders (with each sender's approval status: pending, approved or rejected), bluesky_accounts and bluesky_follows (with a next-poll time).
- **FR-017**: A reader's Google refresh token MUST be stored encrypted with a key held in the database's vault. No plain-text copy MAY exist, and no reader-facing role MAY read the token. Only the server-side workers MAY decrypt it.
- **FR-018**: Row-level security MUST be enabled on every table in the exposed schema, with tests for each table that cover the owner, a different reader, a worker and an anonymous visitor.
- **FR-019**: Deleting a reader MUST delete all of their owned rows, newsletter items, bodies, images and token. Disconnecting Gmail MUST do the same for newsletter data and the token only.

**Queues, runs and errors**

- **FR-020**: There MUST be an enrichment queue for Open Graph description and image backfill (item, domain, status, attempts, next attempt, last error), a feed_runs table (feed, status, item count, latency, time) and a worker_runs table (service, start, end, status), each writable only by workers.
- **FR-021**: There MUST be a pipeline_errors table keyed by fingerprint (service, exception type and the top frame of our own code, without line numbers or values), holding the trimmed traceback, a count, first-seen and last-seen times, a triage status and a pull request link. A repeat of a known fingerprint MUST raise its count and last-seen time instead of adding a row, and a fixed error that returns MUST reopen.
- **FR-022**: Workers MUST be able to claim due rows on any table with a next-poll time (feeds, bluesky_follows) so that two workers never get the same row, and a row with an empty next-poll time MUST count as due.

**The feed view**

- **FR-023**: One view per reader MUST return items from the outlets in their reader_sources, their own newsletters and posts from their selected Bluesky accounts, ordered by feed time, newest first, with their read state joined, and MUST NOT rank, score or personalize in any way (constitution VIII).
- **FR-024**: The feed view MUST be usable with the reader's own credentials and MUST NOT expose another reader's rows, even through the view.

**Worker interfaces**

- **FR-025**: A packages/worker-core skeleton MUST define the fetcher protocol, the raw-item model, the run-logging signature and the error-handler signature, with no behaviour beyond what type checking and tests need. The worker-core feature fills in the behaviour.
- **FR-026**: The raw-item model MUST convert to the item schema, and the signatures MUST accept and return the shapes of the run and error tables, so worker-core can fill them in without changing the contract.

**Process**

- **FR-027**: Every schema, migration and interface in this feature MUST have tests written before the code, covering valid and invalid data, the database rules above, and the checks in FR-004 to FR-007.
- **FR-028**: Migrations MUST be written and tested against the local database stack only, and never applied to a hosted project from a thread.

### Key Entities

- **Source**: an outlet in the shared catalogue (name, home page, publisher domain, whether it is paywalled).
- **Feed**: one way of reading a source (a feed address, a sitemap or a news API adapter), with its poll schedule, its conditional-request state and its health.
- **Item**: one headline, newsletter or Bluesky post, tagged by platform, with the three times, the link and the platform fields. Never article text.
- **Newsletter body**: the raw HTML and email images of one newsletter item, private to the reader.
- **Reader**: a signed-in person. Owns reader_sources, read state, settings, Google token, Gmail account, newsletter senders, Bluesky accounts and follows.
- **Reader item state**: whether a reader has read an item.
- **Google token**: a reader's encrypted Google refresh token.
- **Gmail account**: the reader's connected mailbox and its sync position.
- **Newsletter sender**: a sender seen in a reader's mail and the reader's approval of it.
- **Bluesky account and follow**: an account a reader selected, and the follow relationship imported from their handle, with its poll schedule.
- **Enrichment queue entry**: an item waiting for a worker to add information to it.
- **Feed run and worker run**: one fetch of a feed, and one run of a worker, with status and timings.
- **Pipeline error**: a grouped failure with fingerprint, count, triage status and pull request link.
- **Feed view**: the per-reader, newest-first list described above.
- **Fetcher, raw item, run log, error handler**: the worker-core interfaces.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A new developer or agent can find the definition of any shared shape in one place, and no shared shape (catalogue, items, bodies, reader tables, queues, runs, errors, feed) is defined anywhere else.
- **SC-002**: Regenerating the types from a clean checkout produces zero differences from the committed files, and a deliberately introduced difference is caught every time.
- **SC-003**: 100% of the shared fixtures give the same accept or reject answer in both languages, with at least one valid and one invalid fixture for every shape.
- **SC-004**: 100% of the reader-owned tables are tested as inaccessible to a different reader and to an anonymous visitor, and 0 tables in the exposed schema lack row-level security.
- **SC-005**: A reader's feed query returns only that reader's items in strict newest-first order across all three platforms in every test, including items with missing or future publish times.
- **SC-006**: Features after this one (worker-core, the news worker, the Gmail worker, the Bluesky worker, the client, the admin command) can be specified against the contract without needing a contract change, apart from changes nobody could foresee. At the end of phase 1 the number of contract-change requests raised for things the plan already described is zero.
- **SC-007**: The whole contract check (schemas, drift, fixtures, database match and database tests) runs in the standard pre-push and CI gates, and a clean run finishes in under 10 minutes.

## Assumptions

- The implementation plan's sections "Locked shared schema", "One worker per platform", "When a worker fails" and "Accounts and the feed" are the source of truth for what the contract holds. Where this spec is silent, the plan decides.
- Readers sign in through the database's own authentication; "reader" means an authenticated account in it. The server-side workers act with a service-level credential that readers never hold, and the admin command acts with the same.
- Constitution principle VIII says the app stores no article text. A newsletter's body is the reader's own mail from their own inbox, kept only for them and removed on disconnect, as the plan's Newsletter bodies decision sets out. Chris decided (Dec 8) to amend the constitution to say so (FR-013a).
- Chris decided (Dec 8) that v0 has no retention period: everything ingested is kept indefinitely, overriding the plan's 90-day line. A retention period may be added later, only to save cost. Rejected newsletters are the one immediate deletion, and non-newsletter email is never stored.
- The enrichment queue is scoped by the plan ("How it works", step 5) to Open Graph description and image backfill for items missing them: an item reference, the domain, a status, attempt count, next-attempt time and last error, so the news-enrichment feature can rate-limit per domain with retry and backoff. The fetching behaviour is outside this feature.
- The exact list of source fields (such as paywall status) follows the plan and the phase 0 experiments' results and may be extended only by a contract-change feature after this one merges.
- Seed data for the local database is in scope, because the later features code against it. Real outlets and feeds are not: they are loaded by the admin command.
- There is no user interface in this feature. Admin, client and worker behaviour are separate features.
- Migrations are tested against the local database stack only (the db-migration skill), and are applied to hosted projects by the release process from the environments-and-release feature, never from a thread.
- Existing files outside this feature's areas (tooling, CI configuration) are changed only as far as the new checks need, and those changes are listed in the plan.
