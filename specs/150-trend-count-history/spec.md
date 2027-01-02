# Feature Specification: Save Bluesky trend counts over time

**Feature Branch**: `150-trend-count-history`

**Created**: 2027-01-01

**Status**: Draft

**UI impact**: none

**Input**: User description: "Save Bluesky trend counts over time: a new timestamped snapshot of each listed trend's post count and engagement totals at every check, numbers only, to test later when a story deserves a breaking news banner."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Keep a history of how each trend grows (Priority: P1)

Chris wants to work out later which trends were big enough, fast enough, to deserve a breaking news banner. Bluesky reports only a trend's count at this moment, so the app has to save it at every check.

**Why this priority**: It is the point of the feature, and history that isn't saved can't be recovered.

**Independent Test**: Run two checks against a saved list whose counts differ and read back two snapshots per trend, each with its own time and numbers.

**Acceptance Scenarios**:

1. **Given** a trend on the list, **When** the app checks the list, **Then** it saves a snapshot with the time of the check and the post count Bluesky reported.
2. **Given** a trend with an earlier snapshot, **When** the next check runs, **Then** a second snapshot is added and the first is unchanged, even if no number moved.
3. **Given** Bluesky renames a trend, **When** the next check runs, **Then** the new snapshot belongs to the new name and the earlier ones stay with the old name, and both can be traced to the same Bluesky trend.

---

### User Story 2 - Save engagement beside the post count (Priority: P2)

Each snapshot also holds the total likes, reposts, replies and quotes of the posts the app read from the trend's feed at that check, and how many posts were added up.

**Why this priority**: A later rule may need engagement as well as post count.

**Independent Test**: Run a check against a saved feed with known numbers and compare the totals and the number of posts.

**Acceptance Scenarios**:

1. **Given** a trend's posts were read, **When** the snapshot is saved, **Then** it holds the four totals and the number of distinct posts added up.
2. **Given** a trend's posts could not be read, **When** the snapshot is saved, **Then** it holds the post count, and the totals are left empty rather than zero.

### Edge Cases

- Bluesky reports no post count for a trend, or something that isn't a whole number of 0 or more: the snapshot is saved with that number empty.
- The same post appears twice in a trend's feed: it is added up once.
- The list of trends can't be read at all: nothing is saved for that check.
- Saving a snapshot fails: trending cards are still updated, and the failure is recorded like other failures of the trends check.
- A practice run that stores nothing also saves no snapshots.
- A trend drops off the list: no more snapshots are added, and the earlier ones stay.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: At every check that reads Bluesky's list of trends, the system MUST add one snapshot for each trend it accepts from the list.
- **FR-002**: A snapshot MUST record which trend it belongs to (the Bluesky trend and the name it had at that check) and the time of the check.
- **FR-003**: A snapshot MUST record the post count Bluesky reports for the trend.
- **FR-004**: A snapshot MUST record the total likes, reposts, replies and quotes of the distinct posts read from the trend's feed at that check, and the number of those posts.
- **FR-005**: Earlier snapshots MUST NOT be changed or overwritten.
- **FR-006**: Snapshots MUST hold no post, post address, text, handle or account ID.
- **FR-007**: The feature MUST NOT make any request to Bluesky that the trends check doesn't already make.
- **FR-008**: A failure to save snapshots MUST NOT stop trending cards from being updated, and MUST be recorded.
- **FR-009**: Snapshots MUST NOT be readable by readers or signed-out visitors.
- **FR-010**: Nothing readers or administrators see changes, and no banner is added.

### Key Entities

- **Trend snapshot**: one trend at one check. Holds the trend and name, the time, the reported post count, the four engagement totals and the number of posts added up. A trend has many snapshots.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: After a day of normal running, every successful check has one snapshot for every trend it accepted.
- **SC-002**: For any trend, the change in its post count between any two saved checks can be worked out from the saved data alone.
- **SC-003**: A check takes no more than 2 seconds longer than before, and trending cards behave the same.

## To confirm

- **Engagement totals** (User Story 2) are our reading of Chris's message that the posts' numbers change over time. Without them, each snapshot holds only the post count.
- **Keeping snapshots for good** follows Chris's Dec 8 decision of no retention period. At most 25 trends every 10 minutes is about 1.3 million snapshots a year, roughly 150 to 200 MB of database space (an estimate).

## Assumptions

- The app keeps checking the trend list every 10 minutes; this feature doesn't change how often.
- Totals cover only the posts read at that check, which is not every post in the trend. Posts come and go between checks, so a change in a total is partly a change in which posts were read. The number of posts added up shows how much was read.
- History starts when this ships; nothing earlier can be filled in.
- Looking at the history is done by querying the database. A screen, a report or a banner rule is later work.
