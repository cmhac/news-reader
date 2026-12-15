# Feature Specification: Gmail read state never sets read state in the app

**Feature Branch**: `086-gmail-read-one-way`

**Created**: 2026-12-15

**Status**: Approved by Chris (Dec 15 2026, 8:33 AM ET)

**UI impact**: minor

**Input**: User description: "Stop using Gmail read state to set read state in the app (one-way Gmail sync)." Bug found Dec 15: newsletters that were read or marked read in Gmail (by the reader glancing at them, or by an email-triage tool) were marked read in the app on the next Gmail check, so they never showed under "Unread newsletters" at the top of the feed. Chris (Dec 15, 8:29 AM ET): "We shouldn't be using the Gmail read status to determine whether or not something is read in this app. Like, it's very likely that a user might open an email or glance at it or accidentally mark it as read, but still want it to come into this app and appear at the top of their feed. So, stop doing that."

**Evidence (dev, Dec 15)**: from Dec 14 7:30 AM ET to Dec 15 7:30 AM ET, 11 of Chris's newsletters (and 1 of another reader's) were marked read in the app inside Gmail check runs, in batches at 7:30 AM and 5:30 PM ET, about 10 minutes after a scheduled email triage marked mail read in Gmail. Before Dec 14, newsletters were marked read only by reading them in the app or by Mark all read.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - A newsletter read in Gmail still arrives unread in the app (Priority: P1)

A reader connects Gmail with sync on. A newsletter arrives in their inbox. Before the app has shown it, the reader (or a tool acting for them) opens it or marks it read in Gmail. The app's next Gmail check stores the newsletter. It appears in the app as unread, at the top of the feed under "Unread newsletters", and stays unread until the reader reads it in the app or marks it read there.

**Why this priority**: This is the bug. Newsletters the reader wants to read in the app vanish from the top of the feed because of something that happened in Gmail.

**Independent Test**: With a newsletter that is already read in Gmail when the Gmail check stores it, the stored newsletter is unread in the app.

**Acceptance Scenarios**:

1. **Given** a new newsletter that is already read in Gmail, **When** the Gmail check stores it, **Then** it is unread in the app and shows under "Unread newsletters".
2. **Given** a newsletter already stored and unread in the app, **When** it is marked read in Gmail and the next Gmail check runs, **Then** it stays unread in the app.

---

### User Story 2 - Marking unread in Gmail does not change the app either (Priority: P2)

A reader read a newsletter in the app. Later they mark the email unread in Gmail. The app leaves the newsletter read: what is read in the app is decided only in the app.

**Why this priority**: The same rule in the other direction, so the app's read state has exactly one source.

**Independent Test**: With a newsletter read in the app and then marked unread in Gmail, the next Gmail check leaves it read in the app.

**Acceptance Scenarios**:

1. **Given** a newsletter read in the app, **When** it is marked unread in Gmail and the next Gmail check runs, **Then** it stays read in the app.

---

### User Story 3 - The app still keeps Gmail tidy (Priority: P2)

A reader with sync on reads a newsletter in the app. As before, the email gets the "News reader" label in Gmail and is marked read there; marking it unread in the app marks it unread in Gmail. Only the Gmail-to-app direction goes away.

**Why this priority**: Chris chose the app-to-Gmail sync (spec 040) and still wants it.

**Independent Test**: Reading a newsletter in the app queues the same Gmail change as before, and the Gmail check sends it.

**Acceptance Scenarios**:

1. **Given** sync on, **When** the reader reads a newsletter in the app, **Then** the email is labelled and marked read in Gmail within one Gmail check, as before.
2. **Given** sync on, **When** the reader marks a newsletter unread in the app, **Then** the email is marked unread in Gmail within one Gmail check, as before.

---

### User Story 4 - The sync offer says what it really does (Priority: P3)

A reader who has not turned sync on sees the "Keep Gmail in sync" offer above the feed. Its text today promises to "keep read and unread the same in both places". The new text says only what happens: newsletters get the label in Gmail, and reading them in the app marks them read in Gmail.

**Why this priority**: The offer would otherwise promise something the app no longer does.

**Independent Test**: The offer's text no longer says read state is kept the same in both places, and says reading in the app marks email read in Gmail.

**Acceptance Scenarios**:

1. **Given** a reader with a read-only grant, **When** the feed shows the sync offer, **Then** its text describes the label and app-to-Gmail read marking, and makes no claim that Gmail changes the app.

### Edge Cases

- A newsletter read in Gmail while the app also has a pending change for it: the app's change is sent to Gmail as before; Gmail's state is never copied back.
- A reader whose Gmail check falls behind and catches up from a backlog: messages are stored unread, as for any other new newsletter.
- Read marks the app already copied from Gmail before this fix stay as they are; restoring them is a separate, one-off data fix (done by hand on dev for Chris's 11 newsletters on Dec 15), not part of this feature.
- A reader who turns sync on for the first time: the existing one-time catch-up still sends the app's read state to Gmail; nothing comes back.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The app MUST NOT change a newsletter's read or unread state in the app because of its read or unread state in Gmail, at any time: when it is first stored, on later Gmail checks, during backlog catch-up, or when sync is turned on.
- **FR-002**: A newly stored newsletter MUST be unread in the app, whatever its state in Gmail.
- **FR-003**: The app-to-Gmail sync from spec 040 MUST keep working unchanged: the "News reader" label, and read and unread changes made in the app sent to Gmail.
- **FR-004**: The system MUST NOT keep any path that can write the app's read state from Gmail data, so the behaviour cannot return by accident; the Gmail check MUST NOT ask Gmail for read-state changes for this purpose.
- **FR-005**: The sync offer's text MUST describe one-way behaviour (label in Gmail, reading in the app marks the email read in Gmail) and MUST NOT promise that read state is kept the same in both places.
- **FR-006**: Regression tests MUST show that a Gmail read change, and a Gmail unread change, leave the app's read state as it was, and that a newsletter already read in Gmail is stored unread.

### Key Entities

- **Reader's read mark**: whether a reader has read a stored newsletter in the app. Set and cleared only by the reader's actions in the app (opening, Mark read or unread, and existing app features that mark read).
- **Pending Gmail change**: an app change waiting to be sent to Gmail (spec 040). Unchanged.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: After the fix ships to dev, zero newsletter read marks are created during Gmail checks (checked over at least two of the reader's email-triage cycles).
- **SC-002**: Every newsletter stored after the fix starts unread in the app and appears under "Unread newsletters" until the reader reads it in the app.
- **SC-003**: Reading a newsletter in the app still marks it read in Gmail within one Gmail check (about 10 minutes).
- **SC-004**: No screen or page still says that read and unread are kept the same in both places.

## Assumptions

- "Never infer app read state from Gmail" covers both directions (read and unread), so the app has one source of read state.
- The app-to-Gmail direction stays as spec 040 built it; Chris did not ask to change it.
- The privacy page does not describe read sync today, so it needs no change (checked Dec 15).
- Settings no longer has a Gmail sync section (spec 069), so only the feed's sync offer and its outcome lines carry sync wording.
- This updates spec 040's two-way decision (clarify Q2) to one-way; spec 040's README gets a status note.
