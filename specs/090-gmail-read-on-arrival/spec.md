# Feature Specification: Approved newsletters are marked read in Gmail as they arrive

**Feature Branch**: `090-gmail-read-on-arrival`

**Created**: 2026-12-15

**Status**: Draft (pre-approved by Chris, Dec 15 2026, 3:51 PM ET: "I auto approve this one since it's small")

**UI impact**: minor

**Input**: User description: "As soon as emails come in from a sender the user has said they want to treat as a newsletter in the app, we can mark them as read in Gmail. The idea is that users don't have to review them in Gmail if they're being handled in the app." (Chris, issue 165.)

## Clarifications

### Session 2026-12-15

Chris pre-approved this spec and asked the thread to take the recommended answers. Questions and answers:

- Q: When a reader marks a newsletter unread in the app, should Gmail still be marked unread? → A: Yes (recommended). The app's latest action always wins; only the arrival default changes. (User Story 3, FR-004)
- Q: When a reader turns sync on later, should newsletters already stored be marked read in Gmail? → A: No (recommended). Keep the existing one-time catch-up, which makes Gmail follow each stored newsletter's state in the app. Only new arrivals are marked read. (Edge Cases)
- Q: Should mail from a sender waiting for review be marked read in Gmail too? → A: No (recommended). Nothing is changed in Gmail until the reader approves the sender. (User Story 2, FR-003)

## User Scenarios & Testing *(mandatory)*

### User Story 1 - A newsletter I follow in the app does not pile up unread in Gmail (Priority: P1)

A reader has connected Gmail with sync on and approved a sender as a newsletter. A new email from that sender arrives. The app stores it, and within one Gmail check it is marked read in Gmail (and labelled "News reader", as today). In the app the newsletter is unread, at the top of the feed under "Unread newsletters". The reader's Gmail inbox no longer shows it as unread mail to deal with.

**Why this priority**: This is the whole feature. A newsletter handled in the app should not also demand attention in Gmail.

**Independent Test**: Store a newsletter for a reader with sync on; the Gmail change queue holds a "mark read" change for it, and the newsletter is unread in the app.

**Acceptance Scenarios**:

1. **Given** sync is on and the sender is approved, **When** a new email from that sender is stored, **Then** it is marked read in Gmail on the next push and is unread in the app.
2. **Given** the same newsletter is already read in Gmail, **When** it is stored, **Then** nothing breaks and it is still unread in the app (spec 086 still holds).

---

### User Story 2 - Mail from senders I have not approved is left alone (Priority: P1)

Email from a sender that is still waiting for review, or that the reader rejected, is never stored and is never touched in Gmail: it stays as it arrived.

**Why this priority**: Marking mail read in a reader's Gmail is only acceptable for mail they told the app to handle.

**Independent Test**: A pending or rejected sender's email produces no stored newsletter and no Gmail change.

**Acceptance Scenarios**:

1. **Given** a sender is waiting for review, **When** its email arrives, **Then** no Gmail change is queued and the email stays unread in Gmail.
2. **Given** a sender was rejected, **When** its email arrives, **Then** the same.
3. **Given** a sender is approved later, **When** its older mail is fetched and stored, **Then** each stored email is marked read in Gmail like any other arrival.

---

### User Story 3 - Marking unread in the app still marks it unread in Gmail (Priority: P2)

A reader marks a newsletter unread in the app. Gmail follows, as it does today. Marking it read in the app marks it read in Gmail.

**Why this priority**: Keeps the existing app-to-Gmail rule. The app's latest change always wins over the arrival mark.

**Independent Test**: Mark an arrived newsletter unread before the push runs; the queued change is "unread".

**Acceptance Scenarios**:

1. **Given** a newsletter just arrived and its "mark read" change is still queued, **When** the reader marks it unread in the app, **Then** Gmail ends up unread.
2. **Given** a newsletter marked read in Gmail on arrival, **When** the reader later marks it unread in the app, **Then** Gmail is marked unread.

---

### Edge Cases

- Sync is off (read-only Gmail access): nothing is changed in Gmail, as today.
- Gmail refuses or the message is gone: the existing retry and drop rules apply; the app is unaffected.
- The reader turns sync on later: newsletters already stored keep the existing one-time catch-up (their Gmail state follows their state in the app); this feature does not mark them read.
- Reading in Gmail or marking unread in Gmail never changes the app (spec 086).
- The app never archives, trashes, deletes or unlabels mail (spec 040).

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: When a newsletter is stored for a reader with Gmail sync on, the system MUST queue a change that marks the email read in Gmail, together with the "News reader" label.
- **FR-002**: The newsletter MUST stay unread in the app regardless of that change.
- **FR-003**: Email from senders that are pending or rejected MUST NOT be stored and MUST NOT be changed in Gmail.
- **FR-004**: A later read or unread action in the app MUST replace the queued or pushed arrival state (the app's latest change wins).
- **FR-005**: Readers without sync on MUST see no change in Gmail.
- **FR-006**: The sync offer above the feed MUST say that newsletters are marked read in Gmail as they arrive, instead of when the reader reads them.
- **FR-007**: This feature MUST NOT bring back reading Gmail state into the app.

### Key Entities

- **Queued Gmail change**: the app's latest wish for one newsletter in one reader's Gmail (add label, read or unread).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: For a reader with sync on, 100% of newly stored newsletters are read in Gmail within two Gmail checks (about 20 minutes).
- **SC-002**: 0 emails from pending or rejected senders are changed in Gmail.
- **SC-003**: 100% of newly stored newsletters are unread in the app.

## Assumptions

- Only stored newsletters come from approved senders (constitution VIII), so "approved" needs no extra check.
- The offer text is the only visible change.
- Reverses the spec 040 clarify answer "leave the Gmail state as it arrived".
