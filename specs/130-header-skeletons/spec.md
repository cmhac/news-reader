# Feature Specification: Header Skeletons

**Feature Branch**: `130-header-skeletons`

**Created**: 2026-12-27

**Status**: Draft

**UI impact**: minor

**Input**: User description: "When I reload the page on a source detail page, there is a flash of placeholder text that says \"this source\" - let's make sure that headers use skeletons, not placeholder text, while awaiting data."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - No stand-in title on a source's feed (Priority: P1)

A reader reloads the page while looking at one source's feed. Where the source's name goes, they see a quiet skeleton bar, then the name. They never see "This source".

**Why this priority**: It is the flash the owner reported.

**Independent Test**: Open one source's feed directly by its address with data held back, look at the header, then release the data.

**Acceptance Scenarios**:

1. **Given** the source's name has not arrived, **When** the page is drawn, **Then** the title is a skeleton bar and no stand-in words are shown.
2. **Given** the name arrives, **When** the title changes, **Then** nothing else on the screen moves.
3. **Given** loading has finished and the name can't be found (or loading failed), **When** the header is drawn, **Then** it shows readable fallback words, not a skeleton that never ends.

### User Story 2 - The same for the other headers that wait for data (Priority: P2)

A reader reloads a topic feed, a saved collection, or an open newsletter. The part of the header that needs data is a skeleton until it arrives, instead of another screen's title ("Feed"), an empty space, or the word "Newsletter".

**Why this priority**: The owner asked for headers in general.

**Independent Test**: Reload each of the three screens with data held back.

**Acceptance Scenarios**:

1. **Given** a topic feed whose topic names have not arrived, **Then** the title is a skeleton, not "Feed".
2. **Given** a saved collection whose name has not arrived, **Then** the title is a skeleton, not blank.
3. **Given** a newsletter opened by its address that has not arrived, **Then** its header shows a skeleton where the newsletter's name and subject go.

### Edge Cases

- A topic address that names no known topic ends on fallback words once topic names have loaded or failed.
- A newsletter that no longer exists shows its existing "no longer available" state and no endless skeleton.
- E-reader mode and the reduced-motion setting show a still skeleton.
- Words that are not the header, such as messages that mention the source by name, must not show a stand-in name while it is unknown.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: While data for a header title is still on its way, the header MUST show a skeleton in place of that title, never stand-in or empty text.
- **FR-002**: This MUST cover the one-source feed, the topic feed, the saved collection and the newsletter reading header (wide and phone layouts).
- **FR-003**: The skeleton MUST take the same height as the title it stands for, so nothing moves when the title arrives.
- **FR-004**: Once loading has finished or failed without a name, the header MUST show readable fallback words.
- **FR-005**: Screen readers MUST be told the title is loading.
- **FR-006**: The skeleton MUST NOT animate in e-reader mode or with reduced motion.
- **FR-007**: A header whose name is already known (for example after moving from the feed to a source) MUST show it at once, with no skeleton.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: On each of the four screens, reloading shows no stand-in or blank title at any moment.
- **SC-002**: The content below each header moves by 0 pixels when the title arrives.
- **SC-003**: No skeleton remains after loading has finished or failed.

## Assumptions

- "Source detail page" means the feed narrowed to one source. Pages that already show a full-page skeleton while loading need no change.
- Keeping the newsletter's name when the list behind the reading view drops the item belongs to spec 127; this feature covers only the time before the newsletter has arrived.
- Shared row heights between sibling screens belong to spec 125.
