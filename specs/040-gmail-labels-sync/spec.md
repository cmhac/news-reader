# Feature Specification: Sync newsletter labels and read state to Gmail

**Feature Branch**: `040-gmail-labels-sync`

**Created**: 2026-12-11

**Status**: Approved by the coordinator, Dec 11, 2026 (under Chris's delegation of Spec Kit work), with clarify answers Q1 A, Q2 B, Q3 A, Q4 A, Q5 A

**UI impact**: minor

<!--
  UI impact: does this feature change what any screen shows?
  none: no. minor: yes, small (no new screen). significant: new screens or a visible redesign;
  mockups (Design artifacts) must be exported to specs/NNN-slug/design/ with a README.md and approved
  by Chris before any UI code is written. `pnpm gate spec-check` enforces this.
-->

**Input**: User description: "Gmail labels and read-state sync (GitHub issue #57, feedback from Chris). When the news reader app ingests a newsletter from a sender the reader approved, the app applies a label in the reader's Gmail (for example "News reader") to that message, so the reader can find their newsletters in Gmail. The newsletter's read state in the app is reflected in Gmail: reading it in the app marks it read in Gmail, and "Mark unread" in the app marks it unread in Gmail. (Clarify settles: label name; whether a new newsletter gets marked unread/left as is in Gmail; whether reading in Gmail also marks it read in the app, i.e. one-way or two-way; whether messages are archived out of the inbox; whether already-stored newsletters get labelled.) This needs the restricted Gmail scope gmail.modify (today the app has only gmail.readonly; both are restricted per Google's scope list, so the app's unverified status and 100-user cap do not change). Every reader who already connected Gmail must reconnect once to grant it; this reconnect must have minimal friction: one clear prompt, one tap that goes straight to Google's consent, the app keeps ingesting newsletters read-only until they reconnect, nothing breaks or nags repeatedly. New connections ask for gmail.modify from the start. The Gmail worker (Render cron every 10 minutes, Python, paced against the 6,000 units/min per-user quota) does the Gmail writes; messages.modify costs 5 units, batchModify 50, labels.create 5. Gmail write failures must never stop ingest. Rejecting a sender or disconnecting Gmail stops further label/read changes; nothing already in Gmail is deleted (the app never deletes mail). Manual steps for Chris: add the gmail.modify scope to the Google Cloud OAuth consent screen Data Access list for project news-reader."

## Background

The app reads a reader's Gmail with read-only permission (spec 015), and the Gmail worker (spec 016) brings mail from senders the reader approved into the feed as newsletters. Today the app never changes anything in Gmail, so the same newsletter stays unread in Gmail after the reader has read it in the app, and there is no way to find, in Gmail, the mail the app picked up.

Issue [#57](https://github.com/cmhac/news-reader/issues/57): Chris asked whether the app should label mail from approved senders in Gmail and keep its read state in step. On Dec 11 he decided to go ahead.

Changing labels and read state needs Google's "read, compose and send" Gmail permission (`gmail.modify`) instead of today's read-only one. Google lists both as restricted permissions, so the app's standing with Google (unverified, 100-user cap, warning screen) does not change. Every reader who already connected Gmail has to say yes to the wider permission once.

## Clarifications

### Session 2026-12-11

Answered by the coordinator (under Chris's delegation of Spec Kit decisions), spec approved with these answers.

- Q: What should the Gmail label be called? → A: "News reader".
- Q: If the reader reads a newsletter in Gmail, should it show as read in the app too? → A: Yes, both ways; the latest change wins (an app change not yet sent to Gmail wins over a Gmail change seen in the same run).
- Q: When the reader turns this on, should newsletters already stored be labelled and synced? → A: Yes, once, in batches.
- Q: What should happen to a newsletter's read state in Gmail when it first arrives? → A: Leave it as it is.
- Q: Should labelled newsletters also be moved out of the Gmail inbox (archived)? → A: No; the app only adds its label and changes read state.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Newsletters are labelled in Gmail (Priority: P1)

A reader with Gmail connected (with the wider permission) gets a newsletter from a sender they approved. When the app brings it into the feed, the same message in Gmail gets the app's label, so the reader can open that label in Gmail and see every newsletter the app picked up.

**Why this priority**: It is the core of the ask and the simplest change that shows the app and Gmail agree.

**Independent Test**: Approve a sender, send a newsletter from it, let the worker run, and check that the message carries the label in Gmail.

**Acceptance Scenarios**:

1. **Given** the reader granted the wider permission and the label does not exist in their Gmail, **When** the worker stores the first newsletter, **Then** the label is created once and applied to that message.
2. **Given** the label exists, **When** a newsletter from an approved sender is stored, **Then** that message has the label in Gmail within one worker run.
3. **Given** a message from a sender still waiting for review or rejected, **When** the worker sees it, **Then** nothing about it changes in Gmail.
4. **Given** the reader renamed or deleted the label in Gmail, **When** the next newsletter arrives, **Then** the app finds its renamed label, or recreates it if deleted, and never fails the run over it.

---

### User Story 2 - Read state matches in the app and in Gmail (Priority: P1)

The reader opens a newsletter in the app (or marks it read, or uses "Mark all read"). In Gmail, the same message is no longer unread. If the reader uses "Mark unread" in the app, the message is unread again in Gmail. It works the other way too: reading a newsletter in Gmail marks it read in the app.

**Why this priority**: Without it the reader has to clear the same newsletters twice, which is the friction Chris raised.

**Independent Test**: Read a stored newsletter in the app, wait one worker run, and check Gmail shows it read; mark it unread in the app and check Gmail again.

**Acceptance Scenarios**:

1. **Given** an unread newsletter, **When** the reader reads it in the app, **Then** within one worker run (at most about 10 minutes) Gmail shows it read.
2. **Given** a read newsletter, **When** the reader taps "Mark unread", **Then** within one worker run Gmail shows it unread.
3. **Given** the reader toggles read and unread several times between runs, **When** the worker runs, **Then** Gmail ends in the app's latest state and only that change is sent.
4. **Given** "Mark all read" covers newsletters, **When** the worker runs, **Then** all of them become read in Gmail, sent in as few requests as Gmail allows.
5. **Given** the reader reads (or marks unread) a stored newsletter in Gmail, **When** the next worker run has finished, **Then** the app shows it read (or unread) too.
6. **Given** the reader changed a newsletter in the app and, before the next run, changed it the other way in Gmail, **When** the worker runs, **Then** the app's change is applied to Gmail and the Gmail change is ignored for that message.

---

### User Story 3 - One-time reconnect with as little friction as possible (Priority: P1)

A reader who connected Gmail before this feature sees one short notice in the app saying the app can now keep Gmail in step, with one button. The button goes straight to Google's permission screen; when they come back, the notice is gone for good and syncing starts. If they ignore or dismiss the notice, the app keeps bringing in newsletters exactly as before, and the notice does not come back on every visit.

**Why this priority**: Without the wider permission nothing in stories 1 and 2 can happen for existing readers (today: Chris).

**Independent Test**: With a read-only connection, open the app, see the notice, tap the button, grant on Google, return, and check the notice is gone and the next run labels mail.

**Acceptance Scenarios**:

1. **Given** a reader connected with read-only permission, **When** they open the feed, **Then** one notice appears above the feed with a single "Turn on" button and a dismiss control.
2. **Given** the notice, **When** the reader taps the button, **Then** they go straight to Google's permission screen with their Gmail account already chosen where possible, and come back to the screen they left.
3. **Given** they granted the wider permission, **When** they return, **Then** the notice is gone everywhere and newsletter ingest carries on without a gap.
4. **Given** they cancel or untick the Gmail box on Google's screen, **When** they return, **Then** the app says Gmail syncing was not turned on, the read-only connection keeps working, and nothing is lost.
5. **Given** they dismiss the notice, **When** they come back later, **Then** the feed notice stays hidden on that device, and Settings › Gmail still shows a quiet "Keep Gmail in step" line with the same button.
6. **Given** a new reader connects Gmail for the first time, **When** they finish Google's screen, **Then** they are asked for the wider permission from the start and never see the notice.

---

### User Story 4 - Stopping is clean (Priority: P2)

When the reader rejects a sender, disconnects Gmail, or revokes the app in their Google account, the app stops changing those messages in Gmail. It never deletes mail, never removes the label from mail it already labelled, and never touches mail that is not a stored newsletter.

**Independent Test**: Reject a sender with labelled mail, read nothing more, check no further Gmail changes happen for it and the existing labels stay.

**Acceptance Scenarios**:

1. **Given** a sender is rejected, **When** the worker runs, **Then** pending Gmail changes for that sender's messages are dropped and no new ones are made.
2. **Given** the reader disconnects Gmail, **When** they reconnect later, **Then** nothing queued before the disconnect is sent.
3. **Given** Google revokes the grant, **When** the worker runs, **Then** the existing reconnect flow (spec 019) applies and pending Gmail changes wait until the reader reconnects.

---

### Edge Cases

- A message was deleted or moved to trash in Gmail before the app changes it: the change is dropped for that message, the run continues.
- Gmail refuses a change (rate limit, server error): ingest is never stopped by it; the change is kept and tried again next run, within the existing per-reader quota pacing (spec 022).
- The reader granted only part of the permissions on Google's screen: the app checks what was granted and keeps or upgrades the connection only when the wider permission is present.
- A newsletter the reader marks read in the app is already read in Gmail: no request is needed beyond what keeps Gmail in the app's state; repeat changes are harmless.
- Many newsletters change at once (Mark all read over hundreds): changes go in batches and spread over runs if the quota budget is used up.
- The worker is catching up on a backlog (first connect or a long outage) instead of reading Gmail's change history: read changes made in Gmail during that gap are not brought into the app; later changes are.
- The reader uses two devices: the feed notice dismissal is per device; granting on one device clears the notice on all.

## Requirements *(mandatory)*

### Functional Requirements

**Permission and reconnect**

- **FR-001**: New Gmail connections MUST ask Google for the wider Gmail permission (`gmail.modify`) instead of read-only, in one consent screen.
- **FR-002**: The app MUST record, per reader, which Gmail permissions their stored grant holds, and decide from that whether Gmail syncing is possible.
- **FR-003**: Readers whose grant is read-only MUST keep getting newsletters exactly as today; this feature MUST NOT break or pause ingest for them.
- **FR-004**: Readers with a read-only grant MUST see one dismissible notice above the feed offering to keep Gmail in step, with one primary button that starts Google's permission screen directly (no extra confirmation step), and the same offer as a line in Settings › Gmail. Dismissing hides the feed notice on that device for good; the Settings line stays until the permission is granted.
- **FR-005**: After a successful upgrade, the reader MUST return to the screen they started from, the notice MUST disappear, and syncing MUST start on the next worker run.
- **FR-006**: A cancelled or partial grant MUST leave the existing read-only connection in place and say so in plain words.

**Labels**

- **FR-007**: For each newsletter the worker stores from an approved sender (for a reader whose grant allows it), the worker MUST apply the app's Gmail label to that message, named "News reader".
- **FR-008**: The worker MUST create the label if it is missing, find it again if the reader renamed it, and MUST NOT create duplicates.
- **FR-009**: The app MUST NOT archive, move, star, trash or delete any message, and MUST NOT remove its label from any message.

**Read state**

- **FR-010**: When a reader's read state for a stored newsletter changes in the app (read, Mark unread, Mark all read), the worker MUST make Gmail match the app's latest state within one worker run.
- **FR-011**: On arrival, the worker MUST leave the message's Gmail read state as it is; from then on the app's read state drives Gmail.
- **FR-012**: When a stored newsletter becomes read or unread in Gmail, the app MUST show the same state after the next worker run. When both sides changed the same message between two runs, the app's pending change wins and is applied to Gmail.
- **FR-013**: Only newsletters stored by the app are ever changed. Mail from waiting or rejected senders, and non-newsletter mail, MUST never be changed.

**Already-stored newsletters**

- **FR-014**: After a reader grants the wider permission, the worker MUST label every newsletter already stored for them once, and make Gmail match the app's read state for each, in batches spread over runs as the quota budget allows. Until that catch-up has finished, Gmail read changes for not-yet-caught-up messages do not change the app.

**Reliability and limits**

- **FR-015**: Gmail changes MUST never stop or delay newsletter ingest for longer than the shared quota pacing allows; a failed change is kept and retried on a later run, a message Gmail says no longer exists is dropped, and a message Gmail refuses five times is dropped and logged.
- **FR-016**: Gmail changes MUST count against the same per-reader quota budget as ingest (spec 022), grouped into batch requests where Gmail allows.
- **FR-017**: Rejecting a sender MUST drop pending Gmail changes for that sender's messages; disconnecting Gmail MUST drop all of the reader's pending changes.
- **FR-018**: Each worker run MUST log, per reader, how many messages were labelled, marked read, marked unread, skipped and failed, without logging message content or addresses.

### Key Entities

- **Gmail grant**: the reader's stored Google permission, now with the list of permissions it holds (read-only or read and modify).
- **Pending Gmail change**: for one stored newsletter, the Gmail state the app wants (labelled, read or unread), kept until the worker has applied it. Only the latest wanted state matters.
- **App label**: the one Gmail label per reader that marks mail the app picked up; the app remembers which Gmail label is its own so a rename does not break it.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: For a reader with the wider permission, 100% of newsletters stored from approved senders carry the app's label in Gmail within 10 minutes of being stored, apart from messages deleted from Gmail first.
- **SC-002**: A read or unread change made in the app shows in Gmail within 10 minutes in at least 99% of cases when Gmail is available.
- **SC-003**: An existing reader can grant the wider permission in at most two taps from opening the app (notice button, then Google's allow), and sees the notice at most once per device after dismissing it.
- **SC-004**: Zero runs where a Gmail change failure stops newsletter ingest for a reader.
- **SC-005**: Zero changes made to mail from waiting or rejected senders, or to non-newsletter mail, and zero messages deleted, archived or unlabelled by the app.

## Manual steps for Chris (outside the repo)

1. Google Cloud console, project "news-reader" › Google Auth Platform › Data Access: add the scope `https://www.googleapis.com/auth/gmail.modify` (keep `gmail.readonly` until every reader has upgraded, then it can be removed). The app is already unverified with a restricted scope, so this adds no new verification step and the 100-user cap is unchanged.
2. After the change is deployed to dev: tap the new notice in the app once to grant the wider permission on his own account.

## Assumptions

- The worker, not the app on the device, makes all Gmail changes, because only the worker holds the reader's Google grant (spec 015); a change can therefore take up to one worker run (every 10 minutes) to show.
- Gmail quota costs (Google's quota page, checked Dec 11 2026): changing one message 5 units, a batch change 50 units, creating a label 5, listing labels 1; per-reader limit 6,000 units per minute.
- `gmail.modify` includes everything `gmail.readonly` allows, so the app asks for it alone for new connections.
- The app does not archive messages out of the inbox (FR-009, clarified); that could come later as its own change.
- Bluesky and news items are not affected.
- Visible UI changes are small: one feed notice, one Settings line and one result message, built from existing design-system parts (no token changes; tokens belong to spec 038).
