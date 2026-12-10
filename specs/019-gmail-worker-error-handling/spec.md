# Feature Specification: Gmail worker error handling

**Feature Branch**: `019-gmail-worker-error-handling`

**Created**: 2026-12-09

**Status**: Draft

**UI impact**: none

**Input**: User description: "Make the Gmail newsletter worker (spec 016) handle Google API errors properly. Found on dev Dec 9 2026 8:10 PM ET: the first run for Chris's connected Gmail fetched messages for about 25 seconds, then one message fetch returned HTTP 403; the worker abandoned the whole reader, saved no position (so the next run restarts from scratch and can hit the same wall forever), reported all-zero counts, and the recorded error says only '/messages/<id> returned 403' because Google's error body is thrown away. Wanted: keep Google's error details in logs and the error record (Chris asked for this); retry Gmail's rate-limit responses with bounded backoff; skip and count a single message that fails for a non-retryable reason; keep progress made before a failure; report real counts even when a reader ends in error."

## Clarifications

### Session 2026-12-09

- Q: Should a message Gmail refuses be skipped for good, or retried next run? → A: Skipped for good, with logs good enough to reprocess it by hand in dev (Chris). Retrying and other handling of the 403 waits until it is diagnosed, so rate-limit and outage answers stop the reader for the run instead of being retried.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Google's reason is visible when Gmail refuses a request (Priority: P1)

When Gmail refuses a request, the person looking at the worker's logs or the recorded pipeline error sees what Google said: the HTTP status, Google's error reason (for example `userRateLimitExceeded` or `insufficientPermissions`) and Google's error message, not just "returned 403".

**Why this priority**: Chris asked for it directly, and without it no Gmail failure can be diagnosed. The Dec 9 failure still cannot be explained because the body was thrown away.

**Independent Test**: Give the worker a faked Gmail that answers one request with a 403 and a Google error body; check that the log line and the recorded pipeline error both contain the status, reason and message, truncated, and contain no access token or message content.

**Acceptance Scenarios**:

1. **Given** Gmail answers a request with a 403 whose body names reason `insufficientPermissions` and a message, **When** the worker handles it, **Then** the worker log and the pipeline error record show the endpoint kind, status 403, reason `insufficientPermissions` and Google's message.
2. **Given** Gmail answers with an error whose body is not JSON or is empty, **When** the worker handles it, **Then** the record shows the status and a short, truncated excerpt of the body (or "no body"), and the run continues as the other rules say.
3. **Given** any recorded Gmail error, **When** it is written to logs or the error record, **Then** it never contains the access token, the refresh token, or any email subject, sender or body text.

---

### User Story 2 - A Gmail slowdown or outage stops the reader cleanly (Priority: P1)

When Gmail says the app is going too fast (429, or 403 with a rate or daily limit reason) or is having trouble (5xx), the worker does not retry within the run for now. It stops that reader for this run, records Google's reason, and keeps the progress made (Story 3), so the next run continues from the same point. Whether to add retries is decided after the Dec 9 403 is diagnosed.

**Why this priority**: These answers are about the account or Google, not one message, so skipping messages would lose mail; stopping and continuing next run loses nothing.

**Independent Test**: Give the worker a faked Gmail that answers the 4th of 6 message fetches with 403 `userRateLimitExceeded`; check that messages 1 to 3 are handled, the reader ends as "Google unavailable" with the reason recorded, the position is after message 3, and no message was skipped.

**Acceptance Scenarios**:

1. **Given** Gmail answers with 429, a 5xx, or 403 with reason `userRateLimitExceeded`, `rateLimitExceeded` or `dailyLimitExceeded`, **When** the worker gets it, **Then** it stops the reader for this run without retrying and without skipping the message, records the detail, and keeps progress.
2. **Given** the next run, **When** it starts that reader, **Then** it begins with the message that was refused.

---

### User Story 3 - Progress is kept when a reader stops part-way (Priority: P1)

If a reader's sync stops part-way for any reason (rate limit, Google outage, an unexpected error), the messages already handled stay handled and the reader's position moves forward to the last message handled, so the next run continues from there instead of starting the 30-day import again.

**Why this priority**: Without it the worker can loop on the same backlog forever and never reach the messages after the failure point.

**Independent Test**: Give the worker a faked Gmail with 10 messages where the 6th fails with a Google outage (5xx); check that the position saved points after message 5, and that a second run starts at message 6.

**Acceptance Scenarios**:

1. **Given** a reader whose sync stops after handling some messages, **When** the run ends, **Then** the saved position is after the last message fully handled, in received-time order.
2. **Given** a sync that stops before any message was handled, **When** the run ends, **Then** the saved position is unchanged.
3. **Given** a stop caused by a revoked grant, **When** the run ends, **Then** the reader is marked as needing reconnection as today, and any progress already made is kept.

---

### User Story 4 - One bad message does not block the rest (Priority: P2)

A single message that Gmail refuses for a reason specific to that message (for example a 403 that is not a rate or daily limit) is skipped for good and counted (a 404, a deleted message, stays treated as gone), and the worker moves on to the next message.

**Why this priority**: One unreadable message should never hold up a reader's whole inbox. It ranks below the first three because the cause of the Dec 9 403 is not yet known.

Skipped messages are skipped for good: the worker never tries them again by itself. While this is worked on in dev, a developer can make the worker reprocess them by hand, using what the log records (Chris, Dec 9).

**Independent Test**: Give the worker a faked Gmail where one of five messages returns a non-rate-limit 403; check that the other four are processed, the skipped count is 1, the error detail is logged, and the run ends ok.

**Acceptance Scenarios**:

1. **Given** one message fetch returns 403 with a reason that is not a rate or daily limit, **When** the worker handles it, **Then** it skips that message for good, counts it as skipped, logs the Google detail together with the reader's short id, the Gmail message id and the saved-position value to use to reprocess it, and continues.
2. **Given** a skipped message in the log, **When** a developer follows the documented manual step (moving the reader's saved position back to just before that message), **Then** the next run processes that message again, and messages already stored are not duplicated.
3. **Given** a message fetch returns 404, **When** the worker handles it, **Then** it treats the message as gone, as today.
4. **Given** more than a set number of messages in one run are skipped for errors (default 20), **When** the next one fails, **Then** the reader stops for this run with an error recorded and progress kept, so a broken credential or permission does not get "skipped" across a whole inbox.
5. **Given** a request that is not a single-message fetch (listing, history, profile) fails with any other error, **When** the worker handles it, **Then** the reader stops for this run with the detail recorded and progress kept.

---

### User Story 5 - Counts tell the truth (Priority: P3)

The per-reader log line and the run summary show how many messages were seen, stored, skipped and left pending, even when a reader ends in error or unavailable.

**Why this priority**: The Dec 9 run reported "seen=0 stored=0" after fetching many messages, which hid what happened.

**Independent Test**: Run a faked reader that stops part-way; check the log line and run summary carry the counts reached before the stop.

**Acceptance Scenarios**:

1. **Given** a reader that ends in error after seeing 40 messages, **When** the run finishes, **Then** its log line shows seen=40 and its status, and the run summary's seen count includes the 40.

### Edge Cases

- A Google error body that is very long: truncated to a fixed length before logging or storing.
- A Google error body that echoes request details: the access token is never in it, but the stored text is still passed through the worker's existing secret redaction.
- Attachment fetches (inline images) that fail: same rules as message fetches; a failed image is skipped and counted, the message is still stored.
- The token exchange itself (spec 015) failing is out of scope here; it keeps its current handling.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Every Gmail request error the worker logs or records MUST include the request kind (profile, list, history, message, attachment), the HTTP status, Google's error reason and Google's error message when the body provides them, truncated to at most 500 characters in total.
- **FR-002**: Recorded Gmail error details MUST NOT contain access or refresh tokens, or email subjects, senders, addresses or bodies; message ids may appear.
- **FR-003**: The worker MUST treat HTTP 429, any 5xx, and 403 with reason `userRateLimitExceeded`, `rateLimitExceeded` or `dailyLimitExceeded` as "Google unavailable": it stops the reader for this run, does not skip the message, and does not retry within the run.
- **FR-004**: Retrying within a run, backoff and request pacing are out of scope until the Dec 9 403 is diagnosed.
- FR-005 and FR-006 (retry rules) were removed by the Dec 9 clarification; IDs are not reused.
- **FR-007**: A single-message fetch (message or attachment) that fails with any other 4xx except 401 and 404 MUST be skipped for good and counted, and the worker MUST continue with the next message. The log line MUST give the reader's short id, the Gmail message id, Google's detail, and the saved-position value that would make the next run start at that message.
- **FR-007a**: The feature MUST document the manual dev step that makes the worker reprocess a skipped message (set the reader's saved position to the logged value), and reprocessing MUST NOT duplicate stored items.
- **FR-008**: A reader MUST stop for the run, with progress kept, after more than 20 messages are skipped for errors in that run (setting, default 20).
- **FR-009**: When a reader's sync stops for any reason after handling messages, its saved position MUST move to after the last fully handled message, so the next run continues from there.
- **FR-010**: The per-reader log line and the run summary MUST report the counts reached before a stop, together with the reader's final status.
- **FR-010a**: A 401 from Gmail (the access token was refused) MUST stop the reader for the run with progress kept; it is never treated as a message-specific skip.
- **FR-011**: The behaviour of revoked grants (mark needs-reconnect), deleted messages (404) and expired history (fall back to time-based listing) MUST stay as it is today.
- **FR-012**: All Gmail behaviour in this feature MUST be tested against faked Gmail responses; no test calls Google.

### Key Entities

- **Gmail error detail**: what the worker keeps from a refused request: request kind, status, Google reason, Google message. Lives only in logs and the existing pipeline error record.
- **Reader position**: the existing saved Gmail position per reader (spec 016), which now also moves forward when a sync stops part-way.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: For every Gmail refusal, someone reading the log or the error record can tell from that record alone whether it was a rate limit, a permission problem, a missing message or an outage.
- **SC-002**: A reader whose first 30-day import is interrupted by a rate limit or outage continues where it stopped on the following runs, with no stored item duplicated and no message skipped because of the interruption.
- **SC-003**: One unreadable message no longer stops a reader: the other messages in the same run are handled.
- **SC-004**: On dev, the next run for Chris's Gmail after this ships either completes the import or records Google's exact reason for stopping.

## Assumptions

- The Dec 9 403 cause is unknown; this feature makes it visible. Retries and any pacing of requests are decided in a later feature once it is diagnosed (Chris, Dec 9).
- No change to the shared data contract or migrations is needed: the error detail goes in the existing pipeline error message text, and the position uses the existing saved-position field (including the existing time-marker form).
- The run's time limit and other settings from spec 016 stay as they are; the skip limit (FR-008) is a new worker setting with a default.
- Only the Gmail newsletter worker changes; the token exchange package (spec 015) and the client are out of scope. The separate question of why Chris's first Google sign-in did not save Gmail is not part of this feature.
