# Feature Specification: No raw links in headlines

**Feature Branch**: `144-strip-headline-links`

**Created**: 2026-12-30

**Status**: Approved by Chris, Dec 30 ("Yes" to "should I remove the raw "politi.co" links from Politico headlines?")

**UI impact**: none

**Input**: User description: "Yes" (Chris, Dec 30), to the question above. Found while checking a day of trending stories (spec 141).

## Clarifications

### Session 2026-12-30

No question was left for Chris. Settled from the data:

- Q: Where do the links come from? → A: Politico puts its whole Bluesky post in the title of the link preview: the headline, an empty line, then a short link on a line of its own. All 119 Politico headlines on dev end in one. No other outlet's do.
- Q: Is it only for Politico? → A: The rule is about the shape, a last line that is only a web address, so it also covers another outlet that starts doing this. An address inside a headline's own line is never touched.
- Q: What about headlines already stored? → A: Politico's are cleaned too, once.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Read a clean headline (Priority: P1)

A reader sees "Trump has few paths to victory in Cuba" and not "Trump has few paths to victory in Cuba politi.co/4DrJBew".

**Why this priority**: It is the fix.

**Independent Test**: Read a Politico post with its real preview and check the headline that is stored.

**Acceptance Scenarios**:

1. **Given** a preview title of a headline, an empty line and a short link, **When** the outlet's post is read, **Then** the stored headline is the first line only.
2. **Given** the same preview in a trend or shared by a person, **When** it is read, **Then** the headline is the same.
3. **Given** Politico headlines stored before the fix, **When** the fix is live, **Then** they have no link either.
4. **Given** a headline that has an address or a slash inside its own line, **When** it is read, **Then** it is unchanged.

### Edge Cases

- **The title is only a link.** It is no headline, and the post is skipped as today (spec 140).
- **Several last lines are links.** All of them are dropped.
- **What is left is a bot-check page's title.** The post is skipped as today.
- **The summary is the same as the cleaned headline.** It is dropped, as today for equal ones.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: When the last line of a link preview's title is only a web address and there is text before it, the headline MUST be the text before it.
- **FR-002**: This MUST hold wherever a preview is read: outlets' own posts, posts by other people, and trends.
- **FR-003**: An address in the same line as other words MUST be kept.
- **FR-004**: Politico headlines already stored that end in a `politi.co` link MUST be cleaned once. No other stored headline MUST change.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: After the deploy, no headline on dev ends in a `politi.co` link.
- **SC-002**: No other outlet's headline changes.

## Assumptions

- A Politico story that is read in the minutes between the cleanup and the new version of the job can keep its link. The check after the deploy looks for this.
- Topic labels and story groups of stored articles are not worked out again. The link is a small part of the text they were made from.

## Related

- [140-skip-unusable-link-titles](../140-skip-unusable-link-titles/), [141-trending-stories](../141-trending-stories/)
