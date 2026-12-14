# Feature Specification: Remove account controls from Sources

**Feature Branch**: `066-remove-account-controls`

**Created**: 2026-12-14

**Status**: Draft

**UI impact**: minor

**Input**: User description: "Remove the Pause/Resume and Remove controls from the Sources page's per-outlet account dropdown (GitHub issue #127, feedback from Chris). Such controls should not be available in the reader app; management controls will come later in a separate proper admin app (not this feature). Remove the outlet's expandable accounts dropdown entirely, and the 'Paused' / 'Needs a look' notes on outlet rows that only existed for it."

## Clarifications

### Session 2026-12-14

- Q: Do the account health lines and "Check handle" also go, or stay somewhere on Sources? → A: They go with the dropdown. Chris's issue says to remove the dropdown "entirely"; the administrator uses the command-line source admin tool until the admin app exists.
- Q: Do the server-side functions that pause, resume and remove accounts stay? → A: Yes. Only the Sources screen stops using them, so no database change and no contract change is needed; the later admin app will use them.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Sources shows outlets with no management controls (Priority: P1)

Someone opens Sources. Each outlet is a simple row: a tick to choose it for their feed, its logo and name, and a tap to open its feed. There is no arrow that opens a dropdown of Bluesky accounts, and nowhere on the page to pause, resume or remove an account. This holds for everyone who signs in, including the person who runs the app.

**Why this priority**: This is the whole request. Controls that change what the app collects belong in a proper admin app later, not in the reader.

**Independent Test**: Sign in as an ordinary reader and as the administrator, open Sources, and check that no outlet row has an accounts arrow and that the words Pause, Resume and Remove appear nowhere on the page.

**Acceptance Scenarios**:

1. **Given** an ordinary reader on Sources, **When** the page loads, **Then** every outlet row shows only its tick, logo, name and a "Not in your feed" note when it is unticked.
2. **Given** the administrator on Sources, **When** the page loads, **Then** the page looks the same as for a reader apart from the sections the administrator already has for outlet requests, and no outlet row has an accounts dropdown.
3. **Given** any reader on Sources, **When** they tap an outlet's name or logo, **Then** that outlet's feed opens as before.
4. **Given** any reader on Sources, **When** they tick or untick an outlet, **Then** it is added to or taken out of their feed as before.

---

### User Story 2 - Nothing else changes for readers or for ingest (Priority: P2)

Removing the controls changes only what Sources shows. Accounts stay as they are, the app keeps reading from them, and outlet requests, choosing outlets and the feed work as before.

**Why this priority**: Guards against breaking anything while removing a screen section.

**Independent Test**: Run the existing Sources, feed and outlet-request tests; all still pass apart from the tests that covered the removed controls, which are removed with them.

**Acceptance Scenarios**:

1. **Given** accounts that were paused earlier, **When** this change ships, **Then** they stay paused and nothing is changed in the data.
2. **Given** the administrator's outlet requests section, **When** Sources loads, **Then** it still works as before.

### Edge Cases

- An outlet with no accounts, or only paused accounts, looks the same as any other outlet row; the "Paused" note is gone.
- A handle that no longer points at its account is no longer flagged on Sources; it is not a reader's concern.
- A bookmarked or open link to the removed dropdown has nothing to open; nothing breaks.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Sources MUST NOT offer pause, resume or remove for any outlet's accounts, to any signed-in person.
- **FR-002**: Sources MUST NOT show an expandable accounts dropdown on outlet rows, or the arrow that opens it.
- **FR-003**: Outlet rows MUST NOT show the "Paused" and "Needs a look" notes; the "Not in your feed" note stays.
- **FR-004**: Choosing and unchoosing an outlet, opening an outlet's feed, requesting an outlet and the administrator's requests section MUST keep working as before.
- **FR-005**: The change MUST NOT alter stored accounts or what the app ingests.
- **FR-006**: Code, tests and screens that only served the removed controls (account cards, the remove confirmation, pause/resume actions, account health and handle checks on Sources) MUST be removed rather than left unused.
- **FR-007**: Nothing in this feature adds a new way to manage accounts; that is a later admin feature.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: On Sources, for readers and the administrator, zero controls named Pause, Resume or Remove are reachable.
- **SC-002**: Zero outlet rows have an accounts arrow or dropdown.
- **SC-003**: Choosing an outlet, opening its feed and requesting an outlet all still work, checked by tests.
- **SC-004**: No layout or accessibility errors on Sources in light, dark and e-ink.

## Assumptions

- "Source detail" in issue #127 is the accounts dropdown under each outlet on Sources, which only the administrator could open today.
- The account health lines and the "Check handle" action lived only in that dropdown. They go with it, since the dropdown goes entirely; the administrator can use the existing command-line source admin tool until the admin app exists.
- The server-side functions that pause, resume and remove accounts stay in place for the future admin app and the command-line tool; only the Sources screen stops using them.
- No new mockups are needed: the change only removes elements from an existing screen.
