# Feature Specification: Fetch a newsletter's emails right away when a reader approves it

**Feature Branch**: `089-fetch-on-approve`

**Created**: 2026-12-15

**Status**: Approved by Chris (Dec 15 2026, 4:57 PM ET)

**UI impact**: minor

**Input**: User description: "Fetch a newsletter's emails right away when a reader approves it (GitHub issue 161). Today, when a reader approves a newsletter sender that was waiting for review, its newsletters from the last 30 days only arrive after the next background Gmail check, which runs every 10 minutes (the approval message says 'within about 10 minutes'). Wanted: when a reader approves a waiting (suggested) sender, the app fetches that sender's emails from the last 30 days immediately, outside the 10-minute background Gmail job, so they appear in the feed within seconds. Newly fetched newsletters must arrive unread (since spec 086 the app never takes read state from Gmail). Same storage rules as the background job. The background job's approved-sender backfill stays as the safety net." From Chris's Dec 14 brain dump: "When a reader first accepts a suggested newsletter, fetch its emails from the reader's side immediately, outside the background sync."

## Clarifications

### Session 2026-12-15

- Q: Where does the quick fetch run? → A: In the reader's app (Chris, Dec 15 12:56 PM ET). The app's servers hand the app a fresh one-hour, read-only Google token for each approval, made from the Gmail permission already stored; no Google screen, no new sign-in. Chris weighed the cost: the mail-handling rules then exist on the servers and in the app, and the database must accept mail stored by the app.
- Q: May a fetched newsletter's featured picture (spec 044) appear later, after the next background check? → A: No (Chris, Dec 15 1:15 PM ET). Each newsletter arrives complete, featured picture included. The candidate pictures are still measured by the app's servers, as today, so the reader's device never contacts senders' image servers on approval (no IP address shown to senders, no "open" counted).
- Q: Does the fetch start the moment the reader taps Approve, or after the 6-second Undo window? → A: At once (Chris, Dec 15 4:55 PM ET). If the reader taps Undo, everything the fetch stored for that sender is deleted right away and the fetch stops.

**Related**: spec 040 (Gmail sync), spec 050 (one address can carry several newsletters by name), spec 052 (previews of waiting senders), spec 062 (onboarding; first Gmail pass runs in the app), spec 086 (the app never takes read state from Gmail).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Approving a sender fills the feed within seconds (Priority: P1)

A reader opens the list of senders waiting for review (on the Senders page or in the setup steps) and approves one. Within a few seconds, that newsletter's emails from the last 30 days are stored and appear in the feed, unread, under "Unread newsletters" like any newly arrived newsletter. The reader does not have to wait for the next background Gmail check or come back later.

**Why this priority**: This is the whole feature. Today a reader who approves a sender sees nothing happen for up to 10 minutes, which reads as broken, most of all during setup when they are trying the app for the first time.

**Independent Test**: With a connected Gmail account and a waiting sender that has emails in the last 30 days, approve the sender and check that its newsletters are in the feed, unread, within the time in SC-001, with no background Gmail check having run in between.

**Acceptance Scenarios**:

1. **Given** a waiting sender with 4 emails in the last 30 days, **When** the reader approves it, **Then** all 4 are stored for that reader and show in the feed as unread within the time in SC-001.
2. **Given** a sender whose emails were already opened or marked read in Gmail, **When** the reader approves it, **Then** its newsletters arrive unread in the app (spec 086).
3. **Given** the approval succeeds, **When** the fetch is running, **Then** the approval notice tells the reader the newsletters are on their way, and updates to say how many arrived once the fetch ends (or that none were found).
4. **Given** an address that carries several newsletters by name (spec 050), **When** the reader approves one of them, **Then** only the emails of the approved newsletter are stored; the others on that address follow their own decisions.

---

### User Story 2 - Nothing is lost when the quick fetch can't finish (Priority: P1)

A reader approves a sender, then closes the app, loses connection, or Gmail is briefly unavailable. The newsletters still arrive: the background Gmail check picks up whatever the quick fetch did not store, as it does today, and nothing is stored twice.

**Why this priority**: The quick fetch is a speed-up, not a replacement. A failed or interrupted fetch must never leave an approved sender with missing mail.

**Independent Test**: Make the quick fetch fail part-way (or not start), then let one background Gmail check run, and check that every email from the sender's last 30 days is stored exactly once.

**Acceptance Scenarios**:

1. **Given** the quick fetch stored 2 of 5 emails before it stopped, **When** the next background Gmail check runs, **Then** the other 3 are stored and the first 2 are not duplicated.
2. **Given** the quick fetch could not start (for example Gmail refused the request), **When** the reader looks at the approval notice, **Then** it says the newsletters will arrive after the next Gmail check instead, and the background check stores them.
3. **Given** the quick fetch and a background Gmail check run at the same time for the same sender, **When** both finish, **Then** each email is stored once.

---

### User Story 3 - Undo and reject still keep only approved mail (Priority: P2)

A reader approves a sender by mistake and taps Undo, or rejects it right after. Nothing from that sender stays stored: mail from senders the reader has not approved is never kept (constitution VIII).

**Why this priority**: The quick fetch starts storing mail sooner, so the window in which a reader can change their mind now overlaps with storing. The storage rule must still hold.

**Independent Test**: Approve a sender, tap Undo while the fetch is running or right after it ends, and check that no newsletter from that sender is stored and the sender is back to waiting with its previews (spec 052).

**Acceptance Scenarios**:

1. **Given** the reader taps Undo after approving, **When** the fetch is running or has finished, **Then** the fetch stops, every newsletter it stored for that sender is deleted, and the sender is waiting again.
2. **Given** the reader rejects the sender after approving it, **When** the fetch is running, **Then** the fetch stops and nothing from that sender stays stored (as rejection already does).
3. **Given** the reader disconnects Gmail or signs out while a fetch runs, **When** the fetch notices, **Then** it stops; disconnecting deletes stored mail as it does today.

---

### User Story 4 - Approving a sender that was rejected before (Priority: P3)

A reader approves a sender they had rejected earlier (its stored mail was deleted on rejection). The same quick fetch brings back its last 30 days of newsletters.

**Why this priority**: Same need as story 1, less common.

**Independent Test**: Reject an approved sender, approve it again, and check its last 30 days of newsletters return within the time in SC-001.

**Acceptance Scenarios**:

1. **Given** a rejected sender with emails in the last 30 days, **When** the reader approves it, **Then** those newsletters are stored again, unread, within the time in SC-001.

---

### Edge Cases

- A sender with no emails in the last 30 days: the fetch ends at once and the notice says no recent newsletters were found; future emails arrive through the background check.
- A sender with many emails in 30 days (for example a daily newsletter, about 30): all are fetched; the fetch keeps within Gmail's per-user rate limits and the time in SC-002.
- The reader approves several senders quickly one after another: each gets its own fetch; together they stay within Gmail's per-user limits, and any that run out of time are finished by the background check.
- An email already stored (for example by a background check that ran a moment earlier) is not stored again.
- The reader's Gmail permission was withdrawn or expired: no fetch; the account shows the existing "reconnect Gmail" state, and the approval itself is still saved.
- The reader is offline when approving: the approval is saved as today when the connection returns, and the newsletters arrive through the quick fetch if it can run then, or the background check.
- Approving during setup (spec 062) while the setup's first Gmail pass is still running: the approval's fetch does not break the first pass or exceed Gmail's limits for the reader.
- A non-newsletter email from the same address (for example a receipt from a shop that also sends a newsletter): the same rules decide what is a newsletter as in the background check; non-newsletter email is never stored.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: When a reader approves a sender that was waiting for review or rejected, the system MUST start fetching that sender's emails from the last 30 days right away, without waiting for the background Gmail check.
- **FR-002**: The quick fetch MUST store exactly what the background Gmail check would store for the same sender and window: the same newsletter detection, sender-by-name matching (spec 050), content cleaning, images, featured picture and feed preview rules.
- **FR-002a**: Each newsletter MUST first appear in the feed complete, with its featured picture (spec 044) when it has one; the picture MUST NOT be left for a later background check. Measuring candidate pictures MUST NOT make the reader's device contact the sender's image servers: it is done by the app's servers, as today.
- **FR-003**: Every newsletter stored by the quick fetch MUST arrive unread in the app, whatever its read state in Gmail (spec 086), and MUST appear in the feed without the reader reloading the page.
- **FR-004**: An email MUST be stored at most once for a reader, whether the quick fetch, the background check, or both reach it.
- **FR-005**: The background Gmail check MUST keep importing recently approved senders' last 30 days as today, so anything the quick fetch did not store arrives on the next check.
- **FR-006**: The approval notice MUST say the newsletters are being fetched while the fetch runs, and MUST then say how many arrived, that none were found in the last 30 days, or that they will arrive after the next Gmail check if the fetch could not finish. The notice MUST NOT promise a wait of "about 10 minutes" when the quick fetch succeeded.
- **FR-007**: If the reader undoes the approval, rejects the sender, disconnects Gmail, or deletes their account while a fetch runs or after it ends, the fetch MUST stop and no mail from that sender MAY remain stored, except where the sender is approved again.
- **FR-008**: The quick fetch MUST stay within Gmail's per-user rate limits together with any other Gmail work running for the same reader (background check, setup's first pass, other quick fetches), and MUST give up cleanly, leaving the rest to the background check, rather than fail the reader's Gmail connection.
- **FR-009**: The quick fetch MUST use only the Gmail permission the reader already gave; it MUST NOT ask the reader to sign in to Google again, or show any Google screen, just to fetch.
- **FR-010**: The quick fetch MUST run in the reader's own app, on their device, like setup's first Gmail pass (spec 062). To read Gmail, the app MUST get a fresh short-lived, read-only Google token from the app's servers for each approval, made from the Gmail permission the reader already gave; the reader MUST NOT see any Google screen or sign in again. The token MUST be given only to the signed-in reader, only for their own mailbox, MUST be held in the app's memory only (never saved on the device, stored by the app's servers, logged or shown), and MUST NOT be usable for anything but reading Gmail.
- **FR-010a**: Mail the app stores this way MUST pass the same checks on the app's servers as any reader change: it is stored only for the signed-in reader, only for a sender that reader has approved, and only while their Gmail is connected.
- **FR-011**: The quick fetch MUST NOT store anything for senders the reader has not approved, MUST NOT keep any email that is not a newsletter, and MUST NOT write any read state to the app from Gmail (constitution VIII, spec 086).
- **FR-012**: Each quick fetch MUST be recorded for the operator (when it started and ended, how many emails were checked and stored, and why it stopped), with no email content in the record, so the speed targets below can be checked on dev.

### Key Entities

- **Approval fetch**: one quick fetch for one reader and one approved sender; has a start and end time, a state (running, done, stopped, failed), counts of emails checked and stored, and the reason it stopped. Holds no email content.
- **Sender** (existing): a reader's decision about a newsletter (waiting, approved, rejected), with when it was decided.
- **Stored newsletter** (existing): one newsletter email kept for one reader, with its read state in the app.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: For a sender with up to 10 emails in the last 30 days, the first newsletter shows in the reader's feed within 10 seconds of approving, and all of them within 20 seconds, in 9 of 10 approvals on dev.
- **SC-002**: For a sender with up to 40 emails in the last 30 days, all are stored within 60 seconds of approving, or the remainder arrives on the next background check.
- **SC-003**: Across 20 test approvals, every email from each approved sender's last 30 days is stored exactly once after at most one background check, with none duplicated and none missing.
- **SC-004**: 100% of newsletters stored by a quick fetch are unread in the app when they first appear.
- **SC-005**: After an Undo or a reject, no newsletter from that sender remains stored, in 100% of tests, whether the fetch was running or done.
- **SC-006**: No reader's Gmail connection is marked as needing reconnection because of quick fetches hitting Gmail's limits.

## Assumptions

- "Approves" covers every place a reader approves a sender today: the Senders page and the setup steps (spec 062). There is no "approve all" action, so each approval starts one fetch.
- The window is the same 30 days the background check and the approved-sender backfill use today.
- The background check's approved-sender backfill stays as it is and acts as the safety net; this feature adds a faster path, it does not remove the slow one.
- The existing approval Undo (6 seconds) stays. The quick fetch starts the moment the approval is saved, without waiting for the Undo window; an Undo removes anything it stored (FR-007).
- The reader's Gmail permission is stored as it is today (spec 015); no new Google permission or scope is needed.
- Gmail's per-user quota is 6,000 units a minute, as measured for spec 062; the plan must check the current figure and time the fetch on dev.
- Approving a sender whose address carries several newsletters (spec 050) fetches only the approved newsletter's emails, as the backfill does today.
- Visible change is limited to the wording of the approval notice (minor UI impact); no new screen.
