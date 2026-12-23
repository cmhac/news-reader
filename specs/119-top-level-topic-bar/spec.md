# Feature Specification: The topic bar shows only top-level topics

**Feature Branch**: `119-top-level-topic-bar`

**Created**: 2026-12-23

**Status**: Approved (Chris, Dec 23)

**UI impact**: minor

**Input**: User description: "In the topic bar above the nav bar that we just implemented, I don't like how it narrows down to sub-topics once you click a high level topic. I think that bar should just display the top level of topics and not narrow down at all." (Chris, Dec 23; GitHub issue 224)

## User Scenarios & Testing *(mandatory)*

### User Story 1 - The bar stays the same after a pick (Priority: P1)

A reader taps a topic in the topic bar. The feed shows only that topic. The bar keeps listing the same top-level topics, with the tapped one selected, so the reader can jump straight to another topic or back to All.

**Why this priority**: It is the whole change.

**Independent Test**: Open the feed, tap a topic that has narrower topics, and see the bar unchanged with that topic selected.

**Acceptance Scenarios**:

1. **Given** the bar shows All and the top-level topics, **When** the reader taps a topic, **Then** the feed shows only items on that topic or anything under it, the bar lists the same tabs with that one selected, and there is no back arrow and no "All <topic>" tab.
2. **Given** a topic is selected, **When** the reader taps another topic, **Then** the feed switches to it in one tap.
3. **Given** a topic is selected, **When** the reader taps All, **Then** the whole feed returns.
4. **Given** a phone, a computer or an e-reader, **When** the reader picks a topic, **Then** the bar behaves the same way in its usual place.

### Edge Cases

- An old link or a restored page that names a narrower topic still filters the feed to it, and the header line names it. The bar shows the top-level topics with the one it belongs to selected.
- A topic with no narrower topics behaves like any other.
- The items shown for a top-level topic do not change: everything under it is still included.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The topic bar MUST list only All and the top-level topics that have items in the reader's feed from the last 7 days, in the same order as today, whatever topic is selected.
- **FR-002**: The topic bar MUST NOT show narrower topics, sports level or region choices, an "All <topic>" tab or a back arrow.
- **FR-003**: Picking a topic MUST filter the feed in place exactly as today, and mark that tab as selected.
- **FR-004**: When the feed is filtered to a narrower topic (from an old link), the bar MUST mark its top-level topic as selected, and tapping that tab MUST widen the feed to the whole topic.
- **FR-005**: Topic labelling, the Wrong topic choices (which keep the full topic list), story groups and opening a newsletter at its section MUST NOT change.

This replaces User Story 2 and FR-017 of `113-topic-labels`, and the part of its FR-005 that says facets narrow the bar.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A reader can go from one top-level topic to any other in one tap.
- **SC-002**: The tabs in the bar are identical before and after a pick.

## Assumptions

- Narrower labels are still stored, so narrowing could come back later without relabelling.
- No new or changed wording: the change only removes the "All <topic>" tab and the back arrow.
