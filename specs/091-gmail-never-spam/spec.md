# Feature Specification: Never touch Gmail spam

**Feature Branch**: `091-gmail-never-spam`

**Created**: 2026-12-16

**Status**: Draft

**UI impact**: none

**Input**: User description: "Never touch Gmail spam (GitHub issue 171). Chris: the app must never touch spam; spam filters are a necessary security feature and the app should respect what Google filters out. Today the 10-minute background Gmail check finds new mail through Gmail history, which includes messages in Spam, so a sender whose only email is in spam appears for review (The Information, Dec 16) and new spam from an approved sender would be stored. The 30-day approved-sender catch-up and the quick fetch on approve (spec 089) already exclude spam. Wanted: no part of the app reads, lists, previews, detects senders from, stores, labels or marks read any message that is in Gmail's Spam folder."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Mail in spam never reaches the app (Priority: P1)

A reader's Gmail puts an email in Spam. The background Gmail check, which runs every 10 minutes, ignores it. If the sender is new, the sender does not appear on the senders page for review. If the sender is already approved, the email is not stored and does not appear in the feed. Google's spam filter is a security feature, and the app respects it.

**Why this priority**: This is the whole feature. Today the background check treats spam like any other new mail, which is how a spam-only sender (The Information) appeared for review on Dec 16.

**Independent Test**: With a test reader, deliver one newsletter-like email to Spam and one to the inbox, run the background check, and confirm that only the inbox email's sender appears for review and only the inbox email is stored.

**Acceptance Scenarios**:

1. **Given** a newsletter-like email from a sender the app has never seen lands in Spam, **When** the background check runs, **Then** no waiting sender is created for it and nothing about the email is saved.
2. **Given** an approved sender's new email lands in Spam, **When** the background check runs, **Then** it is not stored, not labelled and not marked read in Gmail, and it does not appear in the feed.
3. **Given** an email that was in Spam is later moved to the inbox by the reader, **When** a later check or a 30-day catch-up sees it outside Spam, **Then** it is handled like any other email.

---

### User Story 2 - Every Gmail path follows the same rule (Priority: P2)

Every place the app reads Gmail follows the same rule: the background check, the 30-day catch-up for approved senders, the quick fetch on approve, and the first pass during setup. A sender's review state and stored newsletters never depend on which path saw an email first.

**Why this priority**: Paths that disagree caused the Dec 16 confusion. The sender appeared for review because of a spam email, then approving it fetched nothing. One rule removes that mismatch.

**Independent Test**: Run each Gmail path against the same test mailbox with spam present, and confirm that none of them reads, stores or acts on the spam email.

**Acceptance Scenarios**:

1. **Given** a sender's only recent email is in Spam, **When** the reader goes through setup, approves the sender or waits for a catch-up, **Then** nothing is fetched or stored for that email on any path.
2. **Given** the shared rule for which mail is out of bounds, **When** any path decides whether to read an email, **Then** it uses that one rule.

---

### User Story 3 - The app does not act on stored newsletters once Gmail calls them spam (Priority: P3)

A newsletter that is already stored may later be moved to Spam, by the reader or by Gmail. From then on, the app no longer changes that email in Gmail: it doesn't add its label and doesn't mark it read.

**Why this priority**: This is rare, but "never touch spam" applies to writes as well as reads.

**Independent Test**: Store a newsletter, move its email to Spam, then read it in the app, and confirm that Gmail shows no new label or read change on the email.

**Acceptance Scenarios**:

1. **Given** a stored newsletter whose email is now in Spam, **When** the reader reads or unreads it in the app, **Then** no label or read change is sent to Gmail for that email.

---

### Edge Cases

- Gmail moves an email into Spam between the moment the background check lists it and the moment it reads it. The app checks again when it reads the email and skips it if it is in Spam.
- An email is in Spam with a sender name the app already rejected. Nothing changes; the email is ignored.
- A waiting sender was created before this change only from spam (such as The Information, Dec 16). This change does not delete it by itself: see Assumptions.
- Gmail returns an email with no folder information. The app treats it as outside Spam, as it does today.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The app MUST NOT use any email that is in Gmail's Spam folder to detect a newsletter sender, create or update a waiting sender, or fill a waiting sender's preview.
- **FR-002**: The app MUST NOT store any email that is in Spam, including its body, preview, pictures or featured picture, for any reader on any path.
- **FR-003**: The background check MUST skip emails that are in Spam when it reads new mail. It MUST check again at the moment it reads each email, so that an email moved into Spam after it was listed is also skipped.
- **FR-004**: The 30-day catch-up, the quick fetch on approve and the first pass during setup MUST keep excluding Spam, using the same out-of-bounds rule as the background check.
- **FR-005**: The app MUST NOT add its label to, or change the read state of, any email that is in Spam when the change would be sent.
- **FR-006**: An email that leaves Spam (moved to the inbox by the reader) MUST be handled like any other email from then on, by the background check or the next catch-up.
- **FR-007**: The app's privacy page MUST say that the app never reads or changes mail in Gmail's Spam folder.

### Key Entities

- **Out-of-bounds mail**: an email that the app must never read or act on. It covers Spam and keeps the existing exclusions of Trash, Sent and the reader's own mail. It is one shared rule across every Gmail path.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: In tests covering every Gmail path, an email in Spam leads to zero waiting senders, zero stored newsletters and zero Gmail changes.
- **SC-002**: After release, no new waiting sender on dev comes only from spam: a check of new waiting senders over one week finds none whose emails are all in Spam.
- **SC-003**: Every path that reads Gmail uses the one shared out-of-bounds rule, so a single test can confirm the rule for all of them.

## Assumptions

- "Spam" means Gmail's own Spam folder (the SPAM label). Other filters a reader sets up are not affected.
- Trash, Sent and the reader's own mail stay excluded as they are today, and the background check skips them as well, so all paths match.
- Waiting senders and stored newsletters that came from spam before this change are not cleaned up automatically. Chris removes them by hand on dev (The Information, Dec 16).
- When a stored newsletter's email moves to Spam, the app keeps the stored copy and only stops changing the email in Gmail.
- No change to the data contract or the screens is expected, apart from one sentence on the privacy page.
- Related: spec 016 (Gmail newsletter ingest), 040 (label and read sync), 052 (waiting-sender previews), 062 (setup first pass), 089 (fetch on approve), 090 (mark read on arrival).
