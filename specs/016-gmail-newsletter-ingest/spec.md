# Feature Specification: Gmail newsletter ingest

**Feature Branch**: `016-gmail-newsletter-ingest`

**Created**: 2026-12-09

**Status**: Draft

**UI impact**: none

**Input**: User description: "Gmail newsletter ingest worker, built on worker-core and run as a Render cron job every 10 minutes. For each reader with a connected Gmail account it reads new mail with the stored read-only credential (spec 015), finds newsletter candidates, records their senders, and turns mail from approved senders into newsletter items with their HTML. First connect imports the last 30 days. Mail from senders the reader has not approved, and email that is not a newsletter, is never stored. No retention period. Remote images are not loaded by the worker; they stay hidden until the reader allows them. Goal for today: one real run on Chris's own Gmail."

## Clarifications

### Session 2026-12-09

- Q: How does Chris approve newsletter senders for today's test run? → A: A plain command, run by the thread on Chris's say-so (Chris chose this on Dec 9). No new screen; the designed sender screens come later.
- Q: What does newsletter detection look at? → A: Sender and sending domain against a named platform list, the List-Id header, the word "newsletter" in sender, subject or headers, and the message body (Chris, Dec 9: not just sender, subject or headers). List-Unsubscribe and Gmail categories are not used. Reading the body to decide is fine; storing a non-candidate's body is not.
- Q: Are images attached to the email stored? → A: Yes, for that reader only; remote images are never downloaded. Not yet confirmed by Chris, taken as the recommended default and open to change in review.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Newsletters from approved senders appear as items (Priority: P1)

A reader with a connected Gmail account has approved a newsletter sender. Each time the worker runs, new mail from that sender becomes a newsletter item in the reader's feed, with the reader's own copy of the email's HTML, ordered by Gmail's received time.

**Why this priority**: This is the point of the feature and the goal for today: newsletters from Chris's own inbox reach the database.

**Independent Test**: With a faked Gmail holding three newsletters from an approved sender and one from an unapproved sender, run the worker once and check items, bodies and senders; run it again and check that nothing is duplicated.

**Acceptance Scenarios**:

1. **Given** an approved sender with two new emails in the connected inbox, **When** the worker runs, **Then** two newsletter items exist for that reader, each with title (subject), sender, received time, a short description, and the email's HTML stored as that reader's body.
2. **Given** those items exist, **When** the worker runs again with no new mail, **Then** nothing changes and no error is raised.
3. **Given** an email from a sender the reader has not approved, **When** the worker runs, **Then** no item, no body and no image from it is stored.
4. **Given** an email that is not a newsletter (a personal message, a receipt), **When** the worker runs, **Then** nothing about it is stored, not even its subject or sender.
5. **Given** two readers who both receive the same newsletter, **When** the worker runs, **Then** each reader gets their own item and body, and neither sees the other's.

---

### User Story 2 - New newsletter senders are noticed and offered for approval (Priority: P1)

When the worker sees a newsletter candidate from a sender the reader has never decided on, it records that sender (address and display name) as awaiting a decision, without storing any of its mail. The reader later approves or rejects it. Approving makes that sender's recent mail (up to 30 days) arrive on the next run; rejecting deletes anything stored from that sender at once.

**Why this priority**: Nothing may be stored from unapproved senders, so without this there is no way to get any newsletter in.

**Independent Test**: Run against a faked inbox with candidates from three new senders and check that three pending senders exist and no items do; approve one by changing its status and run again; check that its mail within 30 days appears.

**Acceptance Scenarios**:

1. **Given** a candidate email from a new sender, **When** the worker runs, **Then** a sender record exists for that reader with status awaiting decision and how it was detected, and no mail from it is stored.
2. **Given** a pending sender that the reader approves, **When** the worker next runs, **Then** that sender's mail from the last 30 days becomes items.
3. **Given** an approved sender the reader then rejects, **When** the status changes, **Then** its stored items, bodies and images are gone at once (the database's existing rejection rules) and later mail from it is not stored.
4. **Given** a sender already decided, **When** more mail arrives from it, **Then** its decision is never changed by the worker.

---

### User Story 3 - First connect imports the last 30 days (Priority: P1)

The first time the worker sees a reader's Gmail account, it looks back 30 days, records the candidate senders it finds, and imports mail from any already approved senders. After that it only looks at mail newer than where it stopped, so a run takes seconds, not minutes.

**Why this priority**: Without the look-back, a reader sees an empty feed after connecting, and today's test shows nothing for days.

**Independent Test**: Run against a faked inbox with mail from 45, 20 and 2 days ago and check which fall in the window, then run again and check that only mail newer than the stored position is read.

**Acceptance Scenarios**:

1. **Given** a newly connected account with mail from 45 and 20 days ago, **When** the worker first runs, **Then** only the 20-day-old mail is considered.
2. **Given** a completed run, **When** the next run starts, **Then** it reads only mail that arrived after the stored position and records the new position when it finishes.
3. **Given** a run interrupted halfway, **When** the next run starts, **Then** it resumes without losing mail and without duplicating items.

---

### User Story 4 - A broken or revoked Gmail connection fails alone and visibly (Priority: P2)

If Google refuses one reader's stored credential as revoked or expired, the worker marks that account as needing reconnection, logs it, and carries on with every other reader. Reconnecting (spec 015) clears the mark and the next run resumes. Other failures (Google outage, rate limits, a malformed email) are retried later or skipped for that email, logged without any email content or credential, and never stop other readers.

**Why this priority**: A cron job that dies on one reader's problem is useless for several readers, and the sign-in feature depends on the mark to prompt reconnecting.

**Independent Test**: Run with three readers, one whose faked Google answers "revoked", one with a faked outage, and one healthy; check that the healthy reader's mail arrives, the revoked one is marked, and the run log names each result.

**Acceptance Scenarios**:

1. **Given** a revoked credential, **When** the worker runs, **Then** the account's needs-reconnect time is set, the reader is skipped, and the run log records it without any token text.
2. **Given** an account already marked, **When** the worker runs, **Then** it does not call Google for that account until it is cleared.
3. **Given** Google answering with a rate limit or server error, **When** the worker runs, **Then** it backs off, leaves the stored position where it was and retries on a later run.
4. **Given** one email Gmail returns that cannot be parsed, **When** the worker runs, **Then** that email is skipped with a logged reason and the rest are stored.

---

### User Story 5 - Chris can run it once, by hand, on his own Gmail (Priority: P1)

Chris can start a single run on demand against the dev database and his connected Gmail, see what it found (pending senders, items stored, items skipped, errors), and approve a sender so the next run imports its mail. No designed screens are needed for this.

**Why this priority**: It is today's goal. The sender approval screens come later with the newsletter screens, so there must be a plain way to approve for now.

**Independent Test**: Run the one-shot command against a faked Gmail, check the printed summary, then approve a sender with the plain approval command and run it again.

**Acceptance Scenarios**:

1. **Given** a connected account on the dev database, **When** Chris starts one run, **Then** it prints counts of readers processed, candidate senders recorded, items stored and problems, and the run is also written to the run log.
2. **Given** a pending sender, **When** Chris approves it with the plain approval command, **Then** its status becomes approved with the decision time set, and the next run imports its mail.

---

### Edge Cases

- A newsletter with no HTML part (plain text only): the text is stored as simple HTML.
- A very large email: stored up to a size limit; past it the item is stored with a clear "too large to show" body and a link to open it in Gmail, never silently dropped.
- Images: images attached to the email itself may be stored with the reader's body; the worker never downloads remote images from the open web (that would reveal the reader's address and read time to the sender). Remote images stay hidden until the reader allows them.
- Tracking and unsubscribe links in the HTML are kept as they are; the worker does not click or open any link.
- Mail from the reader's own address, drafts, spam and trash labels: never considered.
- The same email arriving twice (a Gmail label change or a re-run): one item.
- A sender switching address or display name: treated as a new sender until the reader decides.
- A reader disconnecting Gmail mid-run: the run stops for that reader and stores nothing more; the disconnect's deletions win.
- Mail timestamps in the future or missing: capped to the time the worker first saw the mail.
- A reader with thousands of candidates in 30 days: capped per run and continued on later runs, so a run never exceeds its time limit.
- Two overlapping cron runs: no duplicate items, and no reader processed by both at once.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: A scheduled job MUST run the worker every 10 minutes and MUST also be runnable once by hand on demand, both on the shared worker framework.
- **FR-002**: For each reader with a connected Gmail account that is not marked as needing reconnection, the worker MUST obtain a short-lived Gmail access credential from the reader's stored credential (spec 015) and read only that reader's mail, read-only.
- **FR-003**: The worker MUST identify newsletter candidates from any of these signals: (a) the sender or sending domain belongs to a named list of newsletter platforms (at least Substack, beehiiv, Ghost, Buttondown, Mailchimp campaign and ConvertKit sending domains; the exact list is kept in one place and extended by a reviewed change); (b) a List-Id header is present; (c) the word "newsletter" appears in the sender name, subject or headers; (d) the message body contains newsletter markers such as the word "newsletter" or a "view in browser" or "view online" link. The List-Unsubscribe header and Gmail's category labels (Promotions, Updates and so on) MUST NOT be used as signals. The body is read in memory only to decide this; a message that is not a candidate has its body discarded unstored (FR-006).
- **FR-004**: The worker MUST record each new candidate sender per reader (address, display name, how it was detected) as awaiting a decision, and MUST never change a sender's decision.
- **FR-005**: The worker MUST turn mail from approved senders, and only those, into newsletter items with title, description, sender, received time (Gmail's received time, capped at first-seen time) and the reader's own copy of the email's HTML.
- **FR-006**: The worker MUST NOT store any content of email from unapproved senders, rejected senders, or email that is not a newsletter candidate. For candidates from new senders only the sender record is kept.
- **FR-007**: The worker MUST be idempotent: re-running over the same mail stores no duplicate items, bodies or images, and overlapping runs never create duplicates.
- **FR-008**: First run for an account MUST look back 30 days; later runs MUST read only mail newer than the stored position, advanced only after the run's results are saved.
- **FR-009**: When a sender becomes approved, the worker MUST import that sender's mail from the last 30 days on a following run, even if the account's stored position is already past it.
- **FR-010**: The worker MUST NOT fetch remote images or follow any link in an email. Images attached to the email may be stored for that reader only.
- **FR-011**: Emails above a size limit MUST be stored as an item with a "too large to show" notice and a link to open it in Gmail, not dropped.
- **FR-012**: A revoked or expired credential MUST set the account's needs-reconnect time (contract field from spec 013) and skip the reader until it is cleared; other errors MUST be retried on later runs without advancing the stored position past unprocessed mail.
- **FR-013**: One reader's or one email's failure MUST NOT stop the run for other readers or emails. Each run MUST be written to the run log with per-reader results, and unexpected errors MUST go through the shared error handler.
- **FR-014**: Credentials, email bodies, subjects and sender addresses MUST NOT appear in logs, error reports, run summaries or test output; logs identify readers and emails by internal ids only.
- **FR-015**: Each run MUST have a time limit and a per-reader cap on emails processed, continuing on the next run, so a run never overlaps its successor for long.
- **FR-016**: There MUST be a plain command to list a reader's pending senders and to approve or reject one, for use until the sender screens exist. Rejection MUST rely on the database's existing delete-on-reject behavior.
- **FR-017**: Everything is kept: the worker MUST NOT delete or expire stored newsletters on any schedule. Deletion happens only on sender rejection, Gmail disconnect or reader deletion.
- **FR-018**: All behavior MUST be tested against a faked Gmail built from saved fixtures (real-shaped emails from Substack, beehiiv and a non-newsletter), never the live Gmail service in automated tests. One manual live run on Chris's own Gmail is the acceptance check for today.
- **FR-019**: The feature MUST NOT edit the shared data contract or migrations; any needed change is requested through the coordinator.

### Key Entities

- **Gmail account**: the reader's connected inbox, with a stored position and a needs-reconnect mark.
- **Newsletter sender**: per reader, an address with a detected-as label and a decision (awaiting, approved, rejected).
- **Newsletter item**: one stored email issue in the reader's feed, with the reader's own HTML body and optional attached images.
- **Run log entry**: one worker run with per-reader counts and outcomes, free of email content.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: On Chris's own Gmail, one real run finds his newsletter senders and, after he approves two of them, a second run stores their last 30 days of issues, with zero issues from unapproved senders.
- **SC-002**: An approved sender's new issue appears in the database within 15 minutes of arriving in Gmail (one 10-minute cron interval plus run time).
- **SC-003**: Running the worker twice in a row over the same mail stores each issue exactly once.
- **SC-004**: With one revoked reader among several, every other reader's mail is still processed in the same run in 100% of tests.
- **SC-005**: No credential, subject, sender address or body text appears in any log, run record or error report, verified by an automated redaction test.
- **SC-006**: A steady-state run for one reader with no new mail finishes in under 10 seconds and makes no more than a small, fixed number of Gmail requests.
- **SC-007**: All new and changed lines are covered 100% by tests, and no automated test calls live Gmail.

## Assumptions

- Spec 015 (sign-in, stored credentials) and spec 013 (the needs-reconnect field, insert-ignore function) land first; this feature builds on the worker framework, the run log, the error handler and the scheduler's cron conventions already merged or in review.
- Runs as a Render cron job every 10 minutes, as decided Dec 9; setting up the Render service and its secrets by hand is part of this feature's runbook, with variable names only in the repository.
- Today's test has only Chris as reader; the design still processes several readers per run.
- Display of newsletters (sandboxed frame, hiding remote images, "always load for this sender") belongs to the later newsletter screens; this feature stores the HTML as received.
- The Gmail "read" permission is all that is requested; the worker never changes, labels, archives or deletes mail in Gmail.
- A trained newsletter classifier may replace rule-based detection later; it is out of scope.
