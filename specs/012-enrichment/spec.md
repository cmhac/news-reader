# Feature Specification: Enrichment worker

**Feature Branch**: `012-enrichment`

**Created**: 2026-12-09

**Status**: Draft

**UI impact**: none

**Input**: User description: "Enrichment worker: a one-shot batch worker that drains the enrichment queue. For news items missing a description or image, read the article page's Open Graph and meta tags and store only the description and image link on the item. Polite per-domain rate limit, identifiable user agent, robots.txt respected, backoff on failure. Never bypass paywalls, never store publisher article text. Runs as a scheduled job every 5 to 10 minutes, so each run handles a bounded batch and exits."

## Clarifications

### Session 2026-12-09

Chris was asleep; each question was answered by the thread with the recommended default, consistent with the implementation plan. Chris reviews these in the pull request.

- Q: How long must the worker wait between requests to the same domain? → A: At least 5 seconds, configurable by environment variable.
- Q: How big is one run's batch? → A: At most 50 entries and a 3-minute time budget, whichever comes first, both configurable; unfinished entries wait for the next run.
- Q: How many attempts and how long between them? → A: Up to 5 attempts; delays start at 10 minutes and double each time, capped at 6 hours; a retry-after hint wins if longer (capped at 24 hours).
- Q: Where does cross-run per-domain rate-limit state live, given the contract has no table for it? → A: In the queue itself, with no contract change: when the worker claims an entry it pushes the next attempt time of that domain's other due entries to now plus the minimum interval, and keeps an in-memory clock for the current run.
- Q: How long may the stored description be? → A: At most 300 characters of plain text, cut at a word boundary with an ellipsis (the contract allows 1,000; a short preview keeps it metadata, not article text).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Items gain a description and image after arriving (Priority: P1)

A news feed delivered an item with no summary and no picture. Within a few minutes of the item being stored, the worker reads the publisher page's public preview tags and fills in the item's description and image link, so the reader sees a normal-looking card.

**Why this priority**: This is the whole point of the feature; without it, bare-headline items stay bare.

**Independent Test**: Seed the queue with items missing a description and/or image, give the worker saved publisher pages, run it once, and check each item now carries the preview description and image link, and its queue entry is done.

**Acceptance Scenarios**:

1. **Given** a queued news item with no description and no image and a page that declares both preview tags, **When** the worker runs, **Then** the item's description and image link are set from the page and the queue entry is marked done.
2. **Given** an item that already has a description but no image, **When** the worker runs, **Then** the existing description is left untouched and only the image link is added.
3. **Given** a page that declares only the fallback tags (Twitter card tags or the plain meta description), **When** the worker runs, **Then** the fallbacks are used in a fixed order of preference.
4. **Given** a page with no usable preview tags, **When** the worker runs, **Then** the entry is marked done with nothing added (nothing more can be learned by retrying).

---

### User Story 2 - Publishers are treated politely (Priority: P1)

Chris wants the app to be a good citizen: no hammering one publisher, no ignoring their rules, and an honest user agent so publishers can identify and contact the operator.

**Why this priority**: Constitution VIII requires polite polling and respect for access rules; a ban would silently break enrichment.

**Independent Test**: Queue many items on one domain and a few on others; run the worker with a fake clock and fake fetcher and check spacing between requests to the same domain, that disallowed paths are never fetched, and that every request carries the identifying user agent.

**Acceptance Scenarios**:

1. **Given** many queued items on one domain, **When** the worker runs, **Then** requests to that domain are spaced by at least the per-domain minimum interval, while other domains are served in the meantime.
2. **Given** a domain whose robots rules disallow the article path, **When** the worker reaches it, **Then** the page is not fetched and the entry is marked done with nothing added.
3. **Given** any request the worker makes, **Then** it carries an identifiable user agent naming the app and a contact address.

---

### User Story 3 - Failures back off and never block the queue (Priority: P2)

A publisher times out, rate-limits us or returns an error. The affected entry is retried later with growing delay and eventually given up on, while other entries keep flowing.

**Why this priority**: Without it, one bad domain would stall or hammer the queue.

**Independent Test**: Simulate timeouts, 429 with a retry-after hint, 5xx and 404; check the status, attempt count and next attempt time of each entry.

**Acceptance Scenarios**:

1. **Given** a temporary failure (timeout, 5xx, 429), **When** the worker handles it, **Then** the entry is marked failed with the error, its attempts increase and its next attempt time moves later (honouring a retry-after hint when given).
2. **Given** a permanent failure (404, 410, non-HTML content) or the maximum number of attempts reached, **When** the worker handles it, **Then** the entry stays failed and is no longer picked up.
3. **Given** one domain keeps failing, **When** the worker runs, **Then** other domains' entries are still processed in the same run.

---

### User Story 4 - A run is bounded, safe to overlap and observable (Priority: P2)

The worker runs from a schedule every 5 to 10 minutes. Each run takes a bounded batch, finishes well inside the interval, and records what it did; a crashed or overlapping run does not lose or double-process work.

**Why this priority**: Operational safety for an unattended job; also feeds the shared run log and error handling.

**Independent Test**: Run the worker against a large queue and check it stops at the batch limit and time budget; simulate a crash mid-batch and check stuck entries are picked up again later.

**Acceptance Scenarios**:

1. **Given** more due entries than the batch limit, **When** the worker runs, **Then** it processes at most the limit, in oldest-due-first order, and exits.
2. **Given** entries left in processing by a run that died, **When** a later run starts, **Then** entries stuck longer than the claim timeout are made due again.
3. **Given** two runs overlap, **Then** no entry is claimed by both.
4. **Given** any run, **Then** it is recorded in the shared run log with counts of entries seen and written, and an unexpected error goes through the shared error handler.

### Edge Cases

- Description in the page is very long or contains markup: it is cleaned to plain text and truncated to 300 characters.
- Image link is relative, protocol-relative, not http(s), or too long: resolved against the page address where possible, otherwise ignored.
- Redirects: followed up to a small limit, and only to http(s); a redirect to a different domain is allowed but the original domain's rate limit still applies to the first request.
- Paywalled pages: only what the publisher serves publicly to an anonymous request is read. A login wall or a paywall page without preview tags is treated as "nothing found".
- Huge responses: only the head of the page is read (size cap); the body is never kept.
- Item deleted between queueing and processing: the entry is cascade-removed, or skipped if gone.
- Item gained a description and image after queueing (for example from a later feed update): nothing is fetched, entry marked done.
- Empty queue: the run records itself and exits successfully.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The worker MUST process each run as a single bounded batch (default 50 entries and a 3-minute budget, configurable) of due queue entries (kind open graph, status pending or retry-eligible failed, next attempt time reached), oldest due first, then exit.
- **FR-002**: Entries MUST move pending to processing when claimed, then to done or failed; claims MUST be exclusive so overlapping runs never process the same entry.
- **FR-003**: Entries stuck in processing past a claim timeout MUST become eligible again.
- **FR-004**: The worker MUST skip fetching when the item already has both a description and an image, and mark the entry done.
- **FR-005**: The worker MUST fetch the item's article URL as an anonymous visitor and read, in order of preference, the Open Graph tags, Twitter card tags, then the plain meta description (and for the image, Open Graph then Twitter image).
- **FR-006**: The worker MUST only fill fields that are empty; existing description or image values MUST NOT be overwritten.
- **FR-007**: The worker MUST NOT store publisher article text. The description is a short preview taken from tags only, plain text, at most 300 characters, cut at a word boundary; only the image link is stored, never the image.
- **FR-008**: The worker MUST NOT bypass paywalls or logins: no credentials, cookies, alternative archives, crawler user agents or other tricks.
- **FR-009**: The worker MUST respect each domain's robots rules and MUST NOT fetch disallowed paths.
- **FR-010**: The worker MUST enforce a minimum interval (default 5 seconds, configurable) between requests to the same domain, within a run and across runs, without letting one slow domain delay others. Cross-run state is kept in the queue's next attempt times; no new storage is added.
- **FR-011**: Every request MUST send an identifiable user agent with the app name and a contact address, configured by environment variable name only (no secrets in the repo).
- **FR-012**: Temporary failures MUST be retried, up to 5 attempts, with exponential backoff (10 minutes doubling, capped at 6 hours, honouring a longer retry-after up to 24 hours), recording the error text (truncated) and incrementing attempts; permanent failures and exhausted attempts MUST end as failed and not be picked up again.
- **FR-013**: Fetching MUST have a connect and total timeout, a redirect limit, a response size cap and an HTML-only content check.
- **FR-014**: Each run MUST be recorded through the shared run logger (service `news`, instance name for this worker) with items seen and written, and unexpected errors MUST go through the shared error handler, then the run exits non-zero.
- **FR-015**: Everything MUST be tested against saved HTML and robots fixtures and fake clocks and fetchers, never live sites, and written against the worker-core interfaces and the data contract without changing either.

### Key Entities

- **Enrichment queue entry**: one pending piece of work for one item (item, kind, domain, status, attempts, next attempt time, last error), defined by the data contract.
- **Item (news)**: the stored headline with optional description and image link; only these two fields are written by this feature.
- **Domain rate-limit state**: when each domain was last requested, derived from stored data so it survives between scheduled runs.
- **Run record**: the shared worker run log entry for each invocation.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: For items whose publisher page has preview tags, 95% of queued items have their missing description and image filled within 15 minutes of being stored, under normal conditions.
- **SC-002**: No domain receives requests closer together than the configured minimum interval, and no disallowed path is ever requested (verified over the full fixture suite).
- **SC-003**: A run finishes within 80% of the shortest scheduling interval and never exceeds its batch limit.
- **SC-004**: Zero publisher article text or image files are stored (verified by a test that scans everything the worker writes).
- **SC-005**: A failing or slow domain delays no other domain's entries within a run.
- **SC-006**: Test coverage meets the project floors (90% per package, 100% on new and changed lines).

## Assumptions

- The data contract (spec 007) is merged and defines the queue, item fields and run log; this feature does not change it. If a contract field turns out to be missing, the request goes through the coordinator.
- Queue entries are created elsewhere (by the news fetcher feature when it stores an item missing a description or image); this feature only drains them.
- Run scheduling (a Render cron job) and deployment configuration belong to the environments and release work; this feature supplies a one-shot entry point.
- The worker-core feature (009) is built in parallel; this feature uses the interfaces that exist in `packages/worker-core` today and rebases onto 009 once it has a pull request.
- The shared run logger, error handler and database access come from worker-core; until then they are faked in tests.
- No user interface is changed; readers just see richer cards.
