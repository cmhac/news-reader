# Feature Specification: Ingest contract update

**Feature Branch**: `013-ingest-contract-update`

**Created**: 2026-12-09

**Status**: Draft

**UI impact**: none

<!--
  No screen changes in this feature. It adds the stored preference that a later sender-settings
  screen will read and write; that screen's mockups belong to the client feature.
-->

**Input**: User description: "Contract update for ingest: (1) an insert-ignore function so workers can store a batch of items and learn which were new, because PostgREST bulk insert with ignore-duplicates fails with 409 on the contract's partial unique indexes; (2) a claim_due_enrichment function that atomically claims due enrichment queue entries, safe under concurrent cron runs; (3) an always-load-remote-images preference on newsletter senders, picked by the reader as 'always for this sender'. Then switch worker-core, enrichment and the news fetchers to (1) and (2) if that is small."

## Clarifications

Answered by the thread with the recommended option while Chris is away; Chris reviews them with the spec.

### Session 2026-12-09

- Q: Should the preference be a simple on/off per sender, or a richer choice (never, ask, always)? → A: On/off. "Always for this sender" is the only choice the reader makes; off means the default of not loading remote images automatically.
- Q: Should Gmail accounts record that Google has revoked access? → A: Yes. Requested by the sign-in spec (015) thread, which reports Chris approved it: a nullable "needs reconnect since" timestamp on Gmail accounts (field name `needs_reconnect_since`), set by the Gmail worker when Google refuses a refresh token as revoked or expired, cleared on reconnect. Added as user story 4 and FR-012.
- Q: Should connecting Gmail be one database call? → A: Yes. The sign-in thread (spec 015) asked for `connect_gmail`, which replaces the stored token and upserts the reader's Gmail account in one transaction, so a failure cannot leave a new token with an old account row. Added as user story 6 and FR-013.
- Q: If one item in a batch breaks a contract rule, should the call reject the whole batch or skip that item and store the rest? → A: Reject the whole batch with a clear error. Workers convert items before storing, so a bad item is a worker bug that should surface, not be silently dropped.
- Q: Should the claim function recover entries abandoned by a crashed run on its own? → A: Yes, through a lease: an entry in progress becomes claimable again after the lease expires, so no separate cleanup job is needed.

## User Scenarios & Testing *(mandatory)*

The "users" here are the ingest workers (fetchers, enrichment, the newsletter worker) and, for the third change, the reader. Today's first real ingest run, on a few test sources and the reader's own Gmail, depends on all three.

### User Story 1 - Store a batch of items and know which were new (Priority: P1)

A worker that has fetched a feed hands the whole batch of items to the database in one call. Items already stored (same source and external id, same reader and external id for newsletters, or same external id for Bluesky) are skipped without error, and the call returns exactly the items that were newly stored.

**Why this priority**: Without it, a re-poll of a feed either fails outright or needs an extra lookup round trip and a one-by-one fallback. Every ingest run hits this, and the enrichment queue entries are created only for new items.

**Independent Test**: Call it twice with the same batch of news items, then with a mixed batch of old and new items, and check the stored rows and the returned list.

**Acceptance Scenarios**:

1. **Given** an empty items table, **When** a batch of three valid news items is inserted, **Then** all three are stored and all three are returned as new.
2. **Given** two of those three already stored, **When** the same batch plus one more is inserted, **Then** nothing fails, only the one new item is stored and returned.
3. **Given** a batch that repeats the same item twice, **When** it is inserted, **Then** one row is stored and returned.
4. **Given** a newsletter item for reader A and the same external id for reader B, **When** both are inserted, **Then** both are stored (uniqueness is per reader).
5. **Given** an item that breaks a contract rule (for example a missing title), **When** the batch is inserted, **Then** the whole call is rejected with a clear error and nothing from it is stored.
6. **Given** a signed-in reader (not a worker), **When** they try to call it, **Then** it is refused.

---

### User Story 2 - Several enrichment workers never claim the same entry (Priority: P1)

An enrichment worker asks for up to N due queue entries. The database hands each due entry to exactly one caller, marks it as in progress, and returns it, even when two cron runs overlap.

**Why this priority**: Render cron runs every 10 minutes and a slow run can overlap the next. The current claim is an optimistic update that can lose races and waste fetches against publishers.

**Independent Test**: Seed due entries, call the claim from two concurrent sessions, and check that no entry is returned twice.

**Acceptance Scenarios**:

1. **Given** five due pending entries, **When** a worker claims three, **Then** three are returned and marked in progress, and two remain claimable.
2. **Given** two overlapping callers each claiming up to five of five entries, **When** both run, **Then** the union is the five entries with no entry returned to both.
3. **Given** entries whose next attempt time is in the future, or already done, **When** a worker claims, **Then** they are not returned.
4. **Given** a failed entry whose retry time has arrived, **When** a worker claims, **Then** it is returned like a pending one.
5. **Given** an entry claimed by a run that crashed, **When** the claim lease has expired, **Then** a later claim returns it again.

---

### User Story 3 - "Always load images" for a newsletter sender (Priority: P2)

A reader can mark a newsletter sender as "always load remote images". The choice is stored with the sender, belongs to that reader, and can be turned off again. By default remote images are not loaded automatically.

**Why this priority**: Needed before the reader screen can offer it, but nothing breaks in the first ingest run without it.

**Independent Test**: As a reader, set the flag on own sender and read it back; try to set it on another reader's sender.

**Acceptance Scenarios**:

1. **Given** a newly seen sender, **When** it is read, **Then** the preference is off.
2. **Given** a reader's own approved sender, **When** the reader turns the preference on, **Then** it is stored and read back as on.
3. **Given** another reader's sender, **When** a reader tries to change the preference, **Then** it is refused.
4. **Given** the preference is on, **When** the reader rejects the sender, **Then** the existing rejection rules apply unchanged (stored mail deleted) and the preference is irrelevant.

---

### User Story 4 - Know when a Gmail account needs reconnecting (Priority: P2)

When Google refuses a stored refresh token as revoked or expired, the Gmail worker records since when the account needs reconnecting. The reader's app can then ask them to reconnect, and reconnecting clears the mark. Requested by the sign-in feature (015).

**Why this priority**: The sign-in feature cannot show a reconnect prompt without it, but ingest runs without it.

**Independent Test**: Set the field as the service role, read it as the owning reader, then clear it.

**Acceptance Scenarios**:

1. **Given** a connected Gmail account, **When** it is read, **Then** needs_reconnect_since is empty.
2. **Given** Google refuses the token, **When** the worker records it, **Then** the timestamp is stored and the reader can read it.
3. **Given** the reader reconnects, **When** the new token is saved, **Then** the field is cleared.
4. **Given** a signed-in reader, **When** they try to set the field directly, **Then** it is refused (only workers set it).

---

### User Story 5 - Workers use the new functions (Priority: P3)

Worker-core's storage, the enrichment worker and the news fetchers call the new functions instead of looking up items first and claiming by optimistic update. If this turns out to be large, it is left as a recorded follow-up.

**Why this priority**: Delivers the value of stories 1 and 2, but the contract change is useful and mergeable on its own.

**Independent Test**: The existing worker-core, fetchers and enrichment suites pass against a real local database with the new calls, and a pass run twice stores no duplicates.

**Acceptance Scenarios**:

1. **Given** a feed with items already stored, **When** a worker pass runs twice, **Then** the second pass stores nothing, raises no error and makes no separate lookup request.
2. **Given** due enrichment entries and two overlapping runs, **When** both run, **Then** each entry is fetched once.

### Edge Cases

- A batch larger than the usual chunk size, and an empty batch (returns nothing, not an error).
- Two workers inserting the same new item at the same moment: exactly one stores it, the other sees it as not new.
- A batch mixing platforms: each row follows its own platform's uniqueness rule.
- A claim asked for zero or a negative number of entries.
- Existing stored senders and fixtures gain the new field with the default, with no data migration needed.
- Entries claimed but never finished (worker killed) must not stay stuck.

### User Story 6 - Connect or reconnect Gmail in one step (Priority: P1)

A signed-in reader connects or reconnects Gmail with one call that stores the new token and records the mailbox address together. Requested by the sign-in feature (015).

**Why this priority**: The sign-in flow cannot finish connecting Gmail safely without it.

**Independent Test**: Call it as a reader for a new connection, a same-address reconnect and a changed address, then with a bad address.

**Acceptance Scenarios**:

1. **Given** no Gmail account, **When** the reader connects, **Then** the token is stored and the account row exists with a connection time.
2. **Given** a connected account marked as needing reconnection, **When** the reader reconnects with the same address, **Then** the mark is cleared and the sync position is kept.
3. **Given** a connected account, **When** the reader connects a different address, **Then** the address changes and the sync position and watch are reset.
4. **Given** an invalid address, **When** the call is made, **Then** it fails and the stored token is unchanged.
5. **Given** an anonymous caller, **When** they call it, **Then** it is refused.

---

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The database MUST offer a function that inserts a batch of items and skips any that duplicate an already stored item under the contract's per-platform uniqueness rules, without raising an error for duplicates.
- **FR-002**: That function MUST return the rows it newly stored, and nothing for skipped duplicates.
- **FR-003**: Items in the batch MUST be validated by the same table rules as a normal insert; one invalid item MUST reject the whole call and store nothing.
- **FR-004**: The function MUST be callable only by the service role, never by signed-in readers or anonymous callers.
- **FR-005**: The database MUST offer a function that claims up to a given number of due enrichment entries (pending, or failed with retry time reached, with next attempt time reached), marks them in progress, and returns them.
- **FR-006**: Concurrent calls to the claim function MUST never return the same entry to two callers.
- **FR-007**: A claimed entry that is never completed MUST become claimable again after a lease period, so a crashed run cannot strand it.
- **FR-008**: The claim function MUST be callable only by the service role.
- **FR-009**: Newsletter senders MUST have an always-load-remote-images preference, off by default, that the owning reader (and only that reader) can change, using the same row-level rules as the sender's other reader-editable fields.
- **FR-013**: The database MUST offer `connect_gmail(token, gmail_email, token_scopes)` for signed-in readers only; in one transaction it MUST replace the stored token (as `save_google_refresh_token` does) and upsert the caller's Gmail account: the address is set, `needs_reconnect_since` is cleared, and if the address changed `history_id`, `last_sync_at` and `watch_expires_at` are reset (a different mailbox starts fresh); `connected_at` is set on first insert only.
- **FR-010**: The shared contract (JSON Schema, generated TypeScript and Python types, fixtures), the migrations and the database tests MUST all cover the three changes, with the contract version raised.
- **FR-011**: Worker-core's storage, the enrichment worker and the news fetchers SHOULD use the new functions, removing the look-up-first and optimistic-claim workarounds, provided the change stays small; otherwise the remaining work MUST be recorded as a follow-up.
- **FR-012**: Gmail accounts MUST have a nullable `needs_reconnect_since` timestamp, empty by default, writable only by the service role (and cleared when a new token is saved), readable by the owning reader.

### Key Entities

- **Item**: the single stored article, post or newsletter issue; unique per source, per reader or per Bluesky id depending on platform.
- **Enrichment queue entry**: one pending metadata backfill for an item, with status, attempts and next attempt time.
- **Newsletter sender**: a sender address for one reader, with approval status and, new here, the always-load-remote-images preference.
- **Gmail account**: a reader's connected Gmail, with, new here, the time since which it needs reconnecting.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Polling a feed twice in a row stores each item once and completes both polls without errors (today the second poll needs a lookup and a fallback).
- **SC-002**: Across 100 concurrent claims over a seeded queue, 0 entries are returned to more than one caller.
- **SC-003**: A crashed run's claimed entries are processed again within one lease period plus one cron interval.
- **SC-004**: A reader can set and clear the always-load-images choice for their own senders, and cannot touch anyone else's, verified by database tests.
- **SC-005**: All existing contract, fixture, database, worker-core, fetcher and enrichment tests still pass, with 100% coverage on new and changed lines.
- **SC-006**: The first real ingest run on a few test sources and the reader's Gmail completes without a duplicate-key error.

## Assumptions

- The lease period for an in-progress enrichment entry is a few minutes, longer than the 180 s enrichment batch limit; the exact value is decided in the plan.
- "Always load" is per sender and per reader; there is no global setting in this feature (the existing reader settings are untouched).
- No screens change here. The sender settings screen that exposes the preference belongs to the client feature, which will add its mockups.
- This branches from main after PRs 17, 18 and 19. Open PR #15 (enrichment) and PR #16 (source admin) are not merged, so the enrichment worker change may need to wait for PR #15 or be rebased onto it; if so it is recorded as a follow-up.
- The insert function covers the single items table. Other ingest tables (feed runs, queue entries) already insert without duplicate conflicts and are out of scope.
- Constitution V allows this: it is an explicit contract-change feature, requested by the coordinator.
