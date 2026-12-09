# Feature Specification: News fetchers

**Feature Branch**: `010-news-fetchers`

**Created**: 2026-12-09

**Status**: Draft

**UI impact**: none

**Input**: User description: "Build the news fetchers: Google News sitemap (preferred) and RSS/Atom (fallback) adapters behind the shared Fetcher interface, plus a one-shot batch runner that fetches every active feed (about 150) politely and returns per-feed results for run logging. Headline, summary, link and publish time only; never publisher article text; never bypass a paywall. Tested only against saved fixtures."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Read one feed into raw items (Priority: P1)

The news worker hands a feed (a sitemap or an RSS/Atom URL, plus the conditional-request validators saved from the last successful fetch) to a fetcher and gets back raw news items in the shared contract shape: link, headline, short summary, optional image link and publish time. Nothing else from the publisher is kept.

**Why this priority**: Without a fetcher that turns a feed into valid raw items, nothing reaches the reader's feed. Every other story builds on it.

**Independent Test**: Feed each saved fixture (a Google News sitemap, an RSS 2.0 feed, an Atom feed) through the matching fetcher and compare the items with the expected raw items. Every item validates against the shared contract.

**Acceptance Scenarios**:

1. **Given** a saved Google News sitemap with 20 entries, **When** the sitemap fetcher reads it, **Then** it returns 20 raw items, each with the article link, headline and publish time, and with the sitemap's image link when one is present.
2. **Given** a saved RSS 2.0 feed whose entries carry a headline, a link, a summary and a publish date, **When** the feed fetcher reads it, **Then** each entry becomes one raw item and the summary is plain text, trimmed to the contract's length limit.
3. **Given** a saved Atom feed, **When** the feed fetcher reads it, **Then** it returns the same kind of raw items as for RSS.
4. **Given** an entry whose summary holds the publisher's full article text, **When** it is converted, **Then** the item carries at most a short plain-text summary and never the article body.
5. **Given** any feed, **When** items are returned, **Then** each item's identity is stable between fetches of the same article, so the same article is never counted as new twice.

---

### User Story 2 - Fetch politely and cheaply (Priority: P1)

The fetchers behave like a considerate client: they identify themselves, send the saved ETag and Last-Modified validators so unchanged feeds cost almost nothing, slow down when a host asks them to, never hammer one host, and never give up the whole run because one request is slow.

**Why this priority**: Publishers can block a worker that polls badly, and the constitution requires backoff, conditional requests and an identifiable user agent. It ships together with Story 1.

**Independent Test**: Run the fetchers against a local fake server that answers 304, 429 with Retry-After, 500, slow responses and redirects, and check what the fetcher sent and how it reacted.

**Acceptance Scenarios**:

1. **Given** a feed fetched before with an ETag and Last-Modified, **When** it is fetched again, **Then** both validators are sent, and a 304 answer returns "not modified" with no items and the old validators kept.
2. **Given** a response with new validators, **When** the fetch succeeds, **Then** the new validators come back with the result so the caller can save them.
3. **Given** a 429 or 503 answer with a Retry-After value, **When** the fetcher reacts, **Then** it waits at least as long as the value asked for, then retries up to a fixed number of times; if the value is over a fixed ceiling it does not wait and the feed fails as rate limited; it reports the HTTP status if it still fails.
4. **Given** several feeds on the same host, **When** a batch runs, **Then** requests to that host are spaced out and never exceed a small fixed number in flight.
5. **Given** a slow or hanging host, **When** the time limit passes, **Then** that feed is reported as failed (timeout) and the others are unaffected.
6. **Given** any request, **When** it is sent, **Then** it carries a plain, identifiable worker user agent that names the project and gives a contact address or site, and no browser impersonation, cookies or login of any kind.

---

### User Story 3 - Run every active feed in one pass (Priority: P1)

A one-shot batch runner takes the list of active feeds (about 150 across the sources), fetches them concurrently within fixed limits, and returns one result per feed: items, validators, HTTP status, latency, and a status of success, not modified or failed with a short error message. One bad feed never stops or slows the rest, and the result of each feed has what the run logger needs to write a feed run entry.

**Why this priority**: The scheduler (a separate feature) will call this on a Render cron schedule. Without it the fetchers cannot be used as a worker.

**Independent Test**: Run the batch against 150 fake feeds, a mix of healthy, not modified, malformed, slow, and failing ones, and check the total time, the per-feed results and that every healthy feed delivered its items.

**Acceptance Scenarios**:

1. **Given** 150 active feeds of which 10 fail in different ways, **When** the batch runs, **Then** it returns 150 results, the 140 healthy ones have their items, and each failure has a status and a short, secret-free error message.
2. **Given** a concurrency limit, **When** the batch runs, **Then** no more than that many feeds are in flight at once.
3. **Given** an overall time budget for the pass, **When** it is reached, **Then** feeds not yet fetched are reported as skipped (not as failed), and the runner returns on time.
4. **Given** the same feed appears twice in the input, **When** the batch runs, **Then** it is fetched once.
5. **Given** a feed result, **When** the caller builds a feed run entry from it, **Then** it needs nothing beyond what the result holds (status, HTTP status, item count, latency, error message).

---

### User Story 4 - Survive messy real-world feeds (Priority: P2)

Real feeds are broken in small ways. The fetchers recover what they can from them and say clearly what they could not.

**Why this priority**: The first six outlets already show differences (sitemap versus RSS, user-agent sensitivity); the full list of about 150 will show many more. This keeps one odd feed from costing a source its coverage.

**Independent Test**: Run the saved "messy" fixtures (truncated XML, wrong declared encoding, relative links, missing dates, duplicates, tracking parameters, HTML in summaries, an HTML error page served as 200) and check each outcome.

**Acceptance Scenarios**:

1. **Given** XML that is cut off mid-way or has a few invalid characters, **When** it is read, **Then** the entries that parsed fully are returned and the result is marked partial, not empty.
2. **Given** a body that is not a feed (an HTML page, an empty body), **When** it is read, **Then** the feed fails with a clear "not a feed" error and no items.
3. **Given** relative links or links with tracking parameters (utm_*, fbclid and similar), **When** items are built, **Then** links are made absolute against the feed address and the tracking parameters are removed, while other query parameters stay.
4. **Given** an entry without a publish date, **When** it is converted, **Then** the item has no publish time (the pipeline later falls back to first-seen time); a date in the future or in a bad format is dropped, not guessed.
5. **Given** an entry without a link or without a headline, **When** it is read, **Then** it is skipped and counted, and the rest of the feed is returned.
6. **Given** the same article listed twice in one feed, or under two addresses that differ only by tracking parameters, **When** items are built, **Then** only one item is returned.
7. **Given** a feed whose declared encoding is wrong or missing, **When** it is read, **Then** headlines are decoded correctly (no mojibake).
8. **Given** a summary with HTML, entities or CDATA, **When** it is converted, **Then** the summary is plain text with entities decoded.
9. **Given** a redirect to another host or a permanent redirect, **When** the fetch follows it, **Then** it follows at most 5 redirects and reports the final address so the caller can update the feed.

---

### User Story 5 - Know which feeds are broken and why (Priority: P3)

Each failure is classified (timeout, connection error, blocked or forbidden, rate limited, server error, not found, not a feed, parse error) so the later reachability check and the source admin can show a source's problem without reading logs.

**Why this priority**: The plan's gate is "no silent feeds". The failure class is what makes a quiet feed visible, but the first pass works without it.

**Independent Test**: Trigger each failure kind against the fake server and check the class and message of the result.

**Acceptance Scenarios**:

1. **Given** each failure kind, **When** it occurs, **Then** the result names exactly one class and a message under the contract's error-length limit.
2. **Given** a feed that answers 403 to a request and 200 to nothing else, **When** it fails, **Then** the class is "blocked", and the message gives the status and host only.
3. **Given** an error whose text contains a URL with credentials or a token, **When** the message is built, **Then** secrets are never included.

### Edge Cases

- A feed that returns 200 with an empty list of items: success with zero items, kept distinct from a failure.
- A feed that returns 200 with an HTML "enable JavaScript / bot check" page: failure of class "blocked or not a feed", never zero items counted as success.
- A very large feed or sitemap (many megabytes): read up to a fixed size cap, then stop and mark the result partial.
- A sitemap index (a sitemap that lists other sitemaps): not followed in this version; reported as "not a news sitemap".
- A gzip-compressed sitemap or feed: decompressed within the size cap.
- Entries in the future by minutes (clock skew): kept; entries far in the future: publish time dropped.
- A headline or summary longer than the contract allows: trimmed at a word boundary with an ellipsis.
- Non-HTTP(S) links (javascript:, mailto:, data:): item skipped.
- The batch is cancelled by a signal (the cron job is stopped): in-flight requests are cancelled, the partial results are still returned.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The system MUST provide a fetcher for Google News sitemaps and a fetcher for RSS (0.9x, 1.0, 2.0) and Atom feeds, each implementing the shared Fetcher interface from the worker-core package, and MUST choose between them by the feed's kind.
- **FR-002**: Each fetcher MUST return raw news items in the shared contract shape (platform "news", stable external id, link, headline, optional summary, optional image link, optional publish time) and MUST validate every item against the contract before returning it.
- **FR-003**: The system MUST keep only the headline, a plain-text summary no longer than the contract's limit, the link, an optional image link and the publish time. It MUST NOT store, request or follow links to article pages, and MUST NOT keep full article text found in a feed's content fields.
- **FR-004**: The system MUST NOT send cookies, credentials, subscriber tokens or browser-impersonating headers, and MUST NOT try to reach content behind a paywall. Cookies are blocked in both directions by `CookielessTransport`, which wraps the transport given to `PoliteClient` (the underlying HTTP client otherwise keeps a cookie jar).
- **FR-005**: The fetcher MUST send an identifiable user agent with a contact address. Provided by worker-core's `PoliteClient` (`POLLER_CONTACT` and the optional `POLLER_USER_AGENT`).
- **FR-006**: The system MUST send If-None-Match and If-Modified-Since when the feed has saved validators, return "not modified" with no items on 304, and return the response's new validators on success.
- **FR-007**: Every request MUST have a time limit and every body a size cap. Provided by `PoliteClient` (`WORKER_FETCH_TIMEOUT_SECONDS`, 5 MiB cap). This package decompresses a raw `.gz` body inside the same cap.
- **FR-008**: Retries, backoff and Retry-After are worker-core's: `PoliteClient` raises `FetchFailure` with `retry_after_seconds` and the pass sets the next poll time. This package does not retry inside a request.
- **FR-009**: Per-host spacing and concurrency are worker-core's (`WORKER_MIN_HOST_INTERVAL_SECONDS`, `WORKER_CONCURRENCY`).
- **FR-010**: The batch runner is worker-core's `run_pass`. This package supplies one `NewsFetcher` (`news_fetcher_factory` for `run_worker`) that dispatches on the feed kind (`rss` and `atom` to the feed parser, `sitemap` to the sitemap parser).
- **FR-011**: A failure in one feed MUST NOT affect another. Provided by `run_pass`; the fetcher keeps no shared mutable state between targets.
- **FR-012**: The system MUST de-duplicate items within a result by normalised link. (One request per distinct feed address is worker-core's claim loop.)
- **FR-013**: The system MUST normalise links: make relative links absolute, drop tracking parameters and fragments, lower-case the host, keep other query parameters, and skip non-HTTP(S) links.
- **FR-014**: The system MUST decode feeds correctly regardless of declared encoding, and recover the complete entries of truncated or slightly malformed XML, marking such a result partial.
- **FR-015**: The system MUST parse publish times from the formats real feeds use (RFC 822 and 2822, ISO 8601, with and without zone) into UTC, and MUST drop a time that is unparseable or implausibly far in the future rather than guess.
- **FR-020**: Fetch status mapping to the feed run status is worker-core's: a returned result is success or not modified, a raised `FetchFailure` is error (timeout when `timed_out`).
- **FR-021**: An item's external id MUST be its normalised link, never the feed's own guid.
- **FR-022**: Limits are worker-core's `WorkerSettings` (defaults and worker-core variables (`SUPABASE_*`, `POLLER_*`, `WORKER_*`)). This package adds no configuration of its own.
- **FR-016**: The system MUST classify each parse failure (blocked, not a feed, parse error) and raise worker-core's `FetchFailure` with a short message that holds the host and reason only, never headers, bodies or URL credentials. Transport failure classes are worker-core's.
- **FR-017**: The system MUST NOT read from or write to the database. Storage, validators, feed runs and polling belong to worker-core; this package returns `FetchResult` values.
- **FR-018**: Every fetcher MUST be tested against saved fixtures and a local fake server, never a live site; the fixtures MUST include at least one real-shaped sample for each of the six first outlets' feed types (sitemap or RSS), cut down to a few entries.
- **FR-019**: Cancellation is worker-core's (`run_pass` `stop` event); the fetcher holds no background tasks.

### Key Entities

- **Feed to fetch**: what the caller passes in: feed id, address, kind (sitemap, rss, atom), saved ETag and Last-Modified. Matches the worker-core fetch target.
- **Raw news item**: link, stable id, headline, optional summary, image link and publish time, exactly as the shared contract defines it.
- **Fetch outcome (per feed)**: status, items, new validators, HTTP status, latency, final address, failure class, message, partial flag, skipped-entry count. It carries what is needed to build a feed run entry.
- **Batch result**: the list of outcomes plus totals (feeds fetched, not modified, failed, skipped, items seen), which map to the run summary.
- **Fetch policy**: the fixed limits (timeouts, size cap, retries, per-host spacing and in-flight cap, overall concurrency, time budget) with defaults and environment overrides.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A pass over 150 feeds, each answering in one second, finishes in under 60 seconds with the default limits.
- **SC-002**: With 10 of 150 feeds failing in ten different ways, 100% of the 140 healthy feeds return all their items and the 10 failures each show the correct failure class, and together they cover all eight classes.
- **SC-003**: An unchanged feed with saved validators costs one request and no body; no repeated fetch downloads the body again in a fixture run of three passes.
- **SC-004**: 100% of returned items validate against the shared contract, and none exceeds the summary limit.
- **SC-005**: Across every saved fixture, zero items carry article body text, and zero requests carry cookies or browser-impersonating headers.
- **SC-006**: No host receives more than the fixed in-flight limit at once, and a host that asks for Retry-After sees no new request before that time (up to the ceiling) in the fake-server tests.
- **SC-007**: The same fixture fetched twice yields the same item identities (zero duplicates after the second pass).
- **SC-008**: Test coverage meets the repository floor and every new line is covered, with no test touching the network.

## Clarifications

### Session 2026-12-09

Answered unattended with plan-consistent defaults (Chris asleep; listed in the pull request description for his review).

- Q: How do fetch outcomes map to the contract's feed run status (success, not_modified, error, timeout)? → A: success and not modified map directly; every failure class except timeout maps to error; timeout maps to timeout; a skipped feed (time budget reached) writes no feed run at all, so the next pass picks it up.
- Q: What is an item's stable external id? → A: the normalised link (absolute, tracking parameters and fragment removed, host lower-cased). The feed's own guid is ignored because publishers reuse and change them; this also lets the sitemap and RSS feeds of one outlet produce the same id for the same article, so storage never counts it twice.
- Q: Are an outlet's sitemap and its RSS feeds both fetched, and who removes the overlap? → A: both are fetched as separate feeds (the plan keeps RSS as fallback and a sitemap as preferred, and the registry lists them separately). The fetchers de-duplicate only within one result; across feeds the id is the same, so the storage step (scheduler feature) removes the overlap.
- Q: What are the default limits? → A: 20 feeds in flight overall; 2 in flight and at least 1 second between request starts per host; 10 s connect and 30 s total per request; 5 MiB body cap after decompression; 2 retries (3 attempts) with 1 s, 2 s delays plus jitter; Retry-After honoured up to 30 s (a longer ask fails the feed as rate limited); 240 s overall time budget so a pass ends inside a 5-minute cron interval. All overridable through environment variables; the defaults are the test fixtures' reference values.
- Q: What do sitemap entries supply for summary and time? → A: the headline comes from the news title, the time from the news publication date (falling back to the entry's last-modified date only when the publication date is missing), the image from the sitemap's image entry when present, and the summary is empty because sitemaps carry none (enrichment fills it later).

- Q: (Rebase, 2026-12-09, after worker-core PR #18 landed) Which parts of the first design duplicate worker-core? → A: the polite HTTP client, retries, per-host limits, the batch runner and outcomes, run logging and configuration. They are removed. Kept: parsing (feed, sitemap, links, dates, text, safe XML), enrichment hints, failure messages. Added: `NewsFetcher` (one worker-core `Fetcher` dispatching on feed kind), a raw-gzip step, and `CookielessTransport` (the concrete reason not to use `PoliteClient` unwrapped: its HTTP client keeps a cookie jar). Accepted behaviour changes: no retry inside a request (the pass backs the target off instead), an over-cap body fails instead of returning a partial feed, no final-URL tracking, configuration through worker-core worker-core variables (`SUPABASE_*`, `POLLER_*`, `WORKER_*`) (not `NEWS_FETCH_*` or `POLLER_*`).

## Assumptions

- The data contract (spec 007) is merged and defines the raw news item, feed, feed kinds, feed run and run summary shapes; this feature changes none of them. If a needed field is missing, the request goes to the coordinator.
- The worker-core feature (009) is the base of this branch. This feature uses its `Fetcher`, `FetchTarget`, `FetchResult`, `PoliteClient` and `FetchFailure`; the claim loop, run logging, error handling and backoff are worker-core's.
- Workers run as one-shot Render cron jobs every 5 to 10 minutes, so the batch runner is one pass over all active feeds, not a long-running loop. Any state kept between passes (validators, failure counts, next poll time) lives in the database and is the scheduler's job.
- The six first outlets are the Washington Post, New York Times, Wall Street Journal, The Atlantic, NBC News and NPR. The seed list and source admin are separate features; fixtures here are cut down samples saved by hand.
- Fixtures are written by hand or cut from public feed formats, and contain only headlines, short summaries and links, no article text.
- A news API adapter is a later addition behind the same interface and is out of scope.
- Enrichment (Open Graph description and image backfill) is a separate feature; the fetchers do not open article pages.
- Terms-of-use review of each publisher's feed (for example NBC's personal-use wording) is deferred to phase 5, as in the plan.
- The code lives under `services/news/fetchers` as a Python package in the uv workspace.
