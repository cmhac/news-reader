# Feature Specification: Story grouping checks every recent article

**Feature Branch**: `143-group-all-recent-stories`

**Created**: 2026-12-30

**Status**: Draft

**UI impact**: none

**Input**: User description: "Story grouping checks every recent article (issue 261). The topics worker compares each new article with recent ones to group the same story from different outlets, but the list it reads is silently cut at 1,000 rows by the Supabase API, so once more than 1,000 articles are recent (over 3,000 since Dec 29, 2026) matching stories stay as separate cards. The worker must read every article that could match a new one, in a fixed order across pages, and only those: from 48 hours before the oldest new article. Matching of newsletter sections to story groups uses the same list and must be complete too. The 0.92 cut-off, the 48-hour window, one article per outlet per group and the feed order do not change. A test covers more than 1,000 recent articles. No interface change. Out of scope: big running stories that split into several groups, merging groups, regrouping articles already labelled. Chris chose this fix on Dec 30."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - The same story shows as one card (Priority: P1)

A reader follows several outlets. When two of them publish the same story within 48 hours, the feed shows one card with the other outlet's story inside it, however many articles all the outlets published in that time.

**Why this priority**: On Dec 30 the feed showed the New York Times and Washington Post stories on the HBO "Harry Potter" ratings one after the other. The two should have been grouped, but the job looked at only part of the recent articles.

**Independent Test**: Give the job more than 1,000 recent articles and a new one that matches an article the shortened list would have missed. The new article joins that article's group.

**Acceptance Scenarios**:

1. **Given** more than 1,000 articles from the last 48 hours, **When** a new article matches any one of them at the current cut-off or above, **Then** the two are in the same group, unless an existing grouping rule prevents it.
2. **Given** the articles stored on dev on Dec 30, **When** the grouping is replayed, **Then** the Harry Potter stories from The New York Times, The Washington Post, Reuters and the Los Angeles Times are in one group.
3. **Given** two articles that score below the cut-off, **When** the job runs, **Then** they stay separate, as today.

---

### User Story 2 - Newsletter sections match every group (Priority: P2)

A newsletter section about a story is matched with that story's group, however many articles are recent.

**Why this priority**: These matches use the same shortened list, so they are missed for the same reason. They are fewer than article matches.

**Independent Test**: With more than 1,000 recent articles, a new newsletter section that matches an article late in the list is matched with that article's group.

**Acceptance Scenarios**:

1. **Given** more than 1,000 recent articles, **When** a new newsletter section matches a grouped article published within 48 hours of it, **Then** the match is saved for that reader only.

---

### Edge Cases

- Exactly 1,000 recent articles, or an exact multiple of it: all are read, and reading stops.
- An old article added late (for example, when a new outlet's older stories arrive): it is compared with articles from the 48 hours before and after it, even when those are more than four days old and are still stored for matching.
- An article is added while the list is being read: no article already in the list is skipped or counted twice because of it.
- Reading part of the list fails: the run fails and is reported as other failures are. It never groups from part of a list.
- A run with no new articles or newsletters doesn't read the list at all, as today.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The job MUST compare each new article with every stored recent article that the 48-hour rule allows, whatever their number.
- **FR-002**: The job MUST read only the articles that could match something new in that run: those from 48 hours before the oldest new article or newsletter onward.
- **FR-003**: Reading the list in parts MUST NOT skip or repeat an article.
- **FR-004**: If any part of the list can't be read, the run MUST fail and be reported, and MUST NOT save groups worked out from part of it.
- **FR-005**: Newsletter sections MUST be matched against every grouped article within 48 hours of them, and each match stays visible only to that newsletter's reader.
- **FR-006**: The grouping rules MUST stay as they are: the 0.92 cut-off, the 48-hour window, and one article per outlet in a group.
- **FR-007**: Grouping MUST NOT change any article's place in the feed (constitution VIII).
- **FR-008**: An automated test MUST cover more than 1,000 recent articles, with the 1,000-row limit in force, and fail without this fix.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: In a replay of the articles stored on dev, 100% of the groups match those worked out from the full list.
- **SC-002**: In the first full day after release, no new article that meets every grouping rule with a recent article is left ungrouped.
- **SC-003**: Each run still finishes before the next one starts 10 minutes later, at today's volume (about 2,000 articles in 48 hours).

## Assumptions

- Articles labelled before the fix are not regrouped. They move down the feed within a day or two.
- Big running stories, such as the strikes on Cuba, can still split into several groups, because each group takes one article per outlet and groups never merge. That is a separate choice for Chris.
- Reading the whole list downloads about 6.5 MB a run at today's volume, or about 28 GB a month, up from about 14 GB. The Supabase Pro plan that dev is on includes 250 GB a month.
- The risk of grouping different stories stays as it is, because the cut-off doesn't change: 92% of the judged pairs in the band at the cut-off were the same story in the Dec 20 test.
- The project's 1,000-row limit stays as it is, because it also protects every other request.
