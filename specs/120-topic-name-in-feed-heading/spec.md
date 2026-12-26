# Feature Specification: The feed heading shows the selected topic

**Feature Branch**: `120-topic-name-in-feed-heading`

**Created**: 2026-12-25

**Status**: Approved (Chris, Dec 26)

**UI impact**: minor

**Input**: User description: "When we select a topic in the ribbon, it should change the 'feed' label to the name of the topic, just as a UI improvement." (Chris, Dec 25). Which topics the bar lists is a separate piece of work and is not part of this spec.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - The heading names the topic (Priority: P1)

A reader taps a topic in the topic bar. The feed shows only that topic, and the big heading at the top of the feed, which always says "Feed" today, now says the topic's name. Tapping All brings back "Feed".

**Why this priority**: It is the whole change. The heading tells the reader at a glance what the list below is.

**Independent Test**: Open the feed, tap a topic in the bar, read the heading; tap All and read it again.

**Acceptance Scenarios**:

1. **Given** the feed shows all items with the heading "Feed", **When** the reader taps a topic in the bar, **Then** the heading shows that topic's name, spelled as on the bar's tab.
2. **Given** a topic is selected, **When** the reader taps another topic, **Then** the heading changes to the new topic's name.
3. **Given** a topic is selected, **When** the reader taps All, **Then** the heading goes back to "Feed".
4. **Given** a topic is selected, **When** the reader looks at the small line under the heading, **Then** it no longer repeats the topic's name: it reads "8 items in your feed · newest first" (with the real count).
5. **Given** a phone, a computer or an e-reader, **When** the reader picks a topic, **Then** the heading changes the same way on each.

### Edge Cases

- An old link or restored page that names a narrower topic still filters the feed, and the heading shows that narrower topic's name.
- A very long topic name wraps or shortens inside the header without pushing the Sources button off the screen or overlapping it.
- The feed heading for a single outlet or newsletter (with its back arrow) does not change.
- The screen's accessible name for the list stays as it is today.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: When a topic is selected in the topic bar, the feed heading MUST show that topic's name instead of "Feed".
- **FR-002**: When no topic is selected (All), the heading MUST show "Feed", as today.
- **FR-003**: The heading MUST update at once when the reader picks a topic, picks another, or picks All, and MUST match after a page reload or an opened link that names a topic.
- **FR-004**: The heading MUST fit on phone, computer and e-reader layouts for the longest topic name without hiding or overlapping the Sources button.
- **FR-005**: While a topic is selected, the small line under the heading MUST drop the topic's name and start with the item count ("8 items in your feed · newest first"), since the heading now carries it. With All selected the line is unchanged.
- **FR-006**: Which topics the bar lists, how the feed is filtered, topic labelling and the single-outlet heading MUST NOT change.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: After any pick in the bar, the heading names the picked topic (or "Feed" for All) in 100% of checked cases on phone, computer and e-reader layouts.
- **SC-002**: A reader can tell which topic the list shows from the heading alone, without looking at the bar.

## Assumptions

- The topic's name is the same name the bar already shows for it; no new wording is written.
- The small line under the heading keeps its item count and "newest first"; only the repeated topic name goes (Chris approved this, Dec 26).
- Nothing about the data, the filter or the bar's tabs changes.
