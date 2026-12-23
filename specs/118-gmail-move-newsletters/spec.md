# Feature Specification: Move approved newsletters out of the Gmail inbox

**Feature Branch**: `118-gmail-move-newsletters`

**Created**: 2026-12-23

**Status**: Approved by Chris (Dec 23, with the mockups)

**UI impact**: minor

**Input**: User description: "I want to add an optional feature, accessible to users in settings, that allows the app to move newsletters from already-approved senders into a specific folder in the user's gmail, instead of just marking it as read which we do now."

GitHub issue: [#225](https://github.com/cmhac/news-reader/issues/225).

Today News reader puts a "News reader" label on every newsletter from an approved sender and marks it read in Gmail (specs 040 and 090). The newsletter stays in the inbox. Gmail's folders are labels, so moving a newsletter means it keeps its label and leaves the inbox. This replaces one promise of spec 040, that News reader never archives mail, for readers who turn the setting on.

## Clarifications

### Session 2026-12-23

- Q: Which Gmail folder should newsletters move into? → A: The existing News reader label.
- Q: Turning it on: move newsletters already in the inbox too? → A: Yes, every stored newsletter still in the inbox moves once. Turning it off doesn't move them back.
- Q: Should moved newsletters also be marked read in Gmail? → A: Yes, marked read as now. They stay unread in News reader.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Newsletters go to a folder instead of the inbox (Priority: P1)

A reader follows their newsletters in News reader and no longer wants to see them in Gmail. In Settings, under Gmail, they turn on one switch. From then on, each new newsletter from a sender they approved leaves the inbox and can be found under the News reader label.

**Why this priority**: It is the whole request.

**Independent Test**: Turn the setting on, let a newsletter from an approved sender arrive, and see it under the News reader label and not in the inbox after the next Gmail check.

**Acceptance Scenarios**:

1. **Given** the setting is on, **When** a newsletter from an approved sender arrives, **Then** after the next Gmail check it carries the News reader label, is marked read and is no longer in the inbox.
2. **Given** the setting is on, **When** mail arrives from a sender who is waiting for review, was rejected, or is not a newsletter sender, **Then** that mail is not changed at all.
3. **Given** the setting is on, **When** a newsletter is moved, **Then** it still appears unread in News reader, exactly as it does today.
4. **Given** a reader never opened this setting, **When** newsletters arrive, **Then** they are labelled and marked read and stay in the inbox, as today.

---

### User Story 2 - Clearing out what is already there (Priority: P2)

The reader's inbox already holds weeks of newsletters. Turning the setting on moves those too, so they do not have to be cleared by hand.

**Why this priority**: Without it the setting looks broken on the day it is turned on, but new mail is handled either way.

**Independent Test**: With stored newsletters still in the inbox, turn the setting on and see them leave the inbox, while everything else in the inbox stays.

**Acceptance Scenarios**:

1. **Given** newsletters that News reader has stored are in the inbox, **When** the reader turns the setting on, **Then** they move to the label within a few Gmail checks.
2. **Given** the reader had already archived or deleted a newsletter, or Gmail holds it in Spam, **When** the setting is turned on, **Then** that newsletter is not touched.
3. **Given** the setting is on, **When** the reader approves a new sender, **Then** that sender's newsletters that News reader fetches from the last 30 days move too.

---

### User Story 3 - Turning it off, or moving one back (Priority: P2)

The reader changes their mind, for all newsletters or for one.

**Why this priority**: News reader is changing someone's mailbox, so stopping has to be immediate and News reader must not fight the reader.

**Independent Test**: Turn the setting off and see the next newsletter stay in the inbox; move one newsletter back to the inbox by hand while the setting is on and see it stay there.

**Acceptance Scenarios**:

1. **Given** the setting is on, **When** the reader turns it off, **Then** no newsletter is moved after that, including any that were waiting to be moved, and newsletters moved earlier stay where they are.
2. **Given** a newsletter was moved, **When** the reader puts it back in the inbox in Gmail, **Then** News reader leaves it there, even if the reader later reads it in News reader.

---

### User Story 4 - Readers who only gave read access (Priority: P3)

A few readers connected Gmail before News reader asked to make changes there. Nothing can be moved for them until they allow it.

**Why this priority**: It affects few readers, but a switch that does nothing would be misleading.

**Independent Test**: Open Settings with a read-only connection and see the setting off with a way to allow changes, not a working switch.

**Acceptance Scenarios**:

1. **Given** a read-only Gmail connection, **When** the reader opens Settings, **Then** the setting shows as off, says permission is needed, and offers to ask Google for it.
2. **Given** the reader allowed it, **When** they return to Settings, **Then** the switch works and is still off until they turn it on.

### Edge Cases

- **Timing**: Gmail is checked about every 10 minutes, so a new newsletter is in the inbox for up to that long, and Gmail's own phone alert may still appear.
- **Conversations**: Gmail groups emails with the same subject. If a group also holds an email News reader did not move, Gmail keeps showing the group in the inbox.
- **Renamed label**: a reader who renamed the label in Gmail, or placed it under another one, keeps using it. If they deleted it, News reader makes it again, as today.
- **Gmail needs reconnecting**: the choice is kept and nothing moves until Gmail is connected again. Then waiting newsletters move.
- **Disconnecting Gmail** forgets the choice. Mail already moved stays where it is. After connecting again the setting is off.
- **Stopping a sender**: its later mail is left alone. Mail already moved stays.
- **A newsletter deleted in Gmail** before it could be moved is skipped without an error.
- **Turning the setting off and on again** moves whatever stored newsletters are in the inbox at that moment, including ones the reader had put back.
- **Failure to save the setting**: the switch goes back to where it was and says it couldn't save.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Settings MUST have one switch, in the Gmail section, that turns moving newsletters on or off for the reader. It is shown only while Gmail is connected.
- **FR-002**: The setting MUST be off for every reader until they turn it on, and MUST belong to the reader, not the device.
- **FR-003**: While the setting is on, each newsletter News reader stores from an approved sender MUST get the News reader label and leave the inbox.
- **FR-004**: The folder MUST be the reader's existing News reader label, whatever they have renamed it to.
- **FR-005**: A moved newsletter MUST also be marked read in Gmail, as newsletters are today, and MUST stay unread in News reader until the reader reads it there.
- **FR-006**: Turning the setting on MUST also move, once, the newsletters News reader has already stored that are in the inbox at that time.
- **FR-007**: News reader MUST only move newsletters it has stored from senders the reader approved. It MUST NOT move or change any other mail.
- **FR-008**: News reader MUST NOT touch mail in Spam or Trash when moving newsletters, and MUST NOT delete any mail.
- **FR-009**: Each newsletter MUST be moved at most once each time the setting is turned on. If the reader puts it back in the inbox, reading or marking it unread in News reader MUST NOT move it again.
- **FR-010**: Turning the setting off MUST stop all moves, including those waiting, and MUST NOT move anything back. Labelling and marking read carry on as today.
- **FR-011**: If a move fails, News reader MUST try again on later checks within the existing limits for Gmail changes, and a failure MUST NOT stop new newsletters from arriving in News reader.
- **FR-012**: A reader whose Gmail connection does not allow changes MUST see the setting as off with a way to allow it, never a switch that does nothing.
- **FR-013**: A reader MUST be able to change only their own setting.
- **FR-014**: The Privacy page MUST say that News reader can move newsletters out of the inbox when the reader turns this on, and MUST no longer say that it never archives anything.
- **FR-015**: The setting MUST say, where the reader turns it on, that newsletters already in the inbox move too.

### Key Entities

- **Gmail connection**: gains the reader's choice to move newsletters.
- **Waiting Gmail change**: one per stored newsletter, already used for the label and read state; it can now also ask for the newsletter to leave the inbox.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: With the setting on, a newsletter from an approved sender is out of the inbox and under the label within 15 minutes of arriving, in normal running.
- **SC-002**: With the setting on, no email from a sender the reader has not approved changes in any way.
- **SC-003**: Readers who never turn the setting on see no difference in Gmail.
- **SC-004**: A reader can turn the setting on in one tap from the Gmail section of Settings.
- **SC-005**: After the setting is turned on, 1,000 newsletters already in the inbox are moved within an hour.

## Assumptions

- "Folder" means a Gmail label. Google's help says labels are different from folders, and its developer guide describes leaving the inbox as removing the inbox label.
- The permission readers already give covers this change, so Google asks for nothing new.
- "Already-approved senders" means the senders under Approved in Review newsletters. There is no choice per sender.
- The setting is not added to setup for new readers.
- Moving newsletters the instant they arrive would need Gmail filters and a further Google permission, so it is out of scope.
