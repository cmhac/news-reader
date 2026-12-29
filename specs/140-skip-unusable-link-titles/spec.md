# Feature Specification: Skip unusable link-preview headlines

**Feature Branch**: `140-skip-unusable-link-titles`

**Created**: 2026-12-29

**Status**: Draft

**UI impact**: none

**Input**: User description: "Skip link previews with unusable headlines at Bluesky ingest. Longreads' own Bluesky link cards sometimes arrive broken: the card title is only the story's web address (e.g. a New York Times book review shared Dec 28) or a bot-check page title such as \"Client Challenge\" with the description \"Please enable JavaScript to proceed.\" (an SF Chronicle story shared Dec 29). The ingest copies card titles as is, so the feed shows a bare URL or \"Client Challenge\". The ingest must not create or update a story from a card whose title is just a URL or a known bot-check or error page title; such posts are skipped and recorded like other skipped link posts. Bot-check matching must be narrow so a real headline containing those words is kept. Existing bad rows are deleted by hand after the fix is live. Chris approved this approach Dec 29."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - No junk headlines in the feed (Priority: P1)

A reader opens an outlet's feed (for example Longreads). Every story shows a real headline. A story whose link preview on Bluesky carried only its web address, or the title of a bot-check page such as "Client Challenge", is not in the feed at all, instead of showing as a bare address or a meaningless phrase.

**Why this priority**: Two stories on dev already show this way. A web address or "Client Challenge" as a headline looks broken and tells the reader nothing.

**Independent Test**: Feed the ingest a post whose link preview title is the story's address, and another whose title is "Client Challenge". Neither creates a story. A post with a normal headline still does.

**Acceptance Scenarios**:

1. **Given** a post from an outlet's official account whose link preview title is the story's web address, **When** the ingest reads it, **Then** no story is created and the post is recorded as skipped.
2. **Given** a post whose link preview title is "Client Challenge", **When** the ingest reads it, **Then** no story is created and the post is recorded as skipped.
3. **Given** a public post by someone else that links to an outlet's story with such a title, **When** the ingest reads it, **Then** it does not count toward adding the story and no headline is taken from it.
4. **Given** a story already stored with a good headline, **When** a later post links to it with a web address or bot-check title, **Then** the stored headline, description and image stay as they are.

---

### User Story 2 - Real headlines are never lost (Priority: P1)

Bot-check phrases are matched only when they are the whole title. A real headline that merely contains such words is kept.

**Why this priority**: Wrongly dropping a real story is worse than showing a rare junk title.

**Independent Test**: Headlines such as "Access Denied: How a Town Lost Its Water" and "Just a Moment in Time" are ingested normally, while the exact titles "Access denied" and "Just a moment..." are skipped.

**Acceptance Scenarios**:

1. **Given** a link preview title that contains "Access denied" inside a longer headline, **When** the ingest reads it, **Then** the story is created as usual.
2. **Given** a link preview title that is exactly a known bot-check phrase, ignoring letter case, extra spaces and trailing dots, **When** the ingest reads it, **Then** the post is skipped.
3. **Given** a headline that starts with a web address but has further words, **When** the ingest reads it, **Then** it is kept.

---

### Edge Cases

- A title that is the address without "https://" (for example "www.nytimes.com/2026/12/19/books/...") counts as an address and is skipped.
- A title that is the address plus surrounding spaces or a trailing slash is skipped.
- The outlet's name or a site name alone as the title (for example "The New York Times") is not covered; only addresses and the known bot-check phrases are.
- A skipped post is not retried by itself. If Longreads later posts the same story with a good preview, that new post creates the story normally.
- Posts already skipped for other reasons keep their existing reasons.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The ingest MUST NOT create a story from a link preview whose title is only a web address (with or without the scheme, with surrounding spaces or a trailing slash).
- **FR-002**: The ingest MUST NOT create a story from a link preview whose whole title is a known bot-check or error page title. The list starts with: "Client Challenge", "Just a moment...", "Attention Required!", "Access denied", "Pardon Our Interruption", "Checking your browser", "Verify you are human", "Are you a robot?". It is kept in one place so it can grow.
- **FR-003**: Matching MUST ignore letter case, extra spaces and trailing punctuation, and MUST compare the whole title, so a longer headline that contains one of the phrases is kept.
- **FR-004**: The rules in FR-001 and FR-002 MUST apply on both ingest paths: the outlets' official accounts and public posts by others that link to an outlet's story.
- **FR-005**: A post skipped under FR-001 or FR-002 MUST be counted in the run's skipped-posts report under the existing "invalid card" reason, without keeping its text, headline or image, and MUST NOT count toward a story being added. (Clarified at planning: the weekly skip record only holds link-resolution skips, so these are counted in the report, as other invalid cards are.)
- **FR-006**: A skipped post MUST NOT change an existing story's headline, description or image.
- **FR-007**: The ingest MUST NOT look up the page to find a better headline (spec 018, FR-010 stands).
- **FR-008**: Existing stories with such headlines are not migrated by the code. Chris deletes the two known rows on dev by hand after the fix is live, so the next pass cannot bring them back.

### Key Entities

- **Link preview**: the card attached to a Bluesky post, with a title, optional description and image.
- **Skipped link post**: the weekly record of a post that was not turned into a story, with its reason.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: After the fix is live, zero stories created from then on have a bare web address or a known bot-check phrase as their headline.
- **SC-002**: Every headline in a saved set of real examples that merely contains a bot-check phrase is still ingested (no false skips).
- **SC-003**: Both known bad Longreads posts, as saved fixtures, produce no story.

## Assumptions

- The cause is on Longreads' side: its own link previews were built from a bot-check page or from nothing. Checked against the live posts on Dec 29.
- Only the two known Longreads rows on dev show the problem today; no other outlet has any.
- The existing "invalid card" skip reason is reused, so no new record type or screen is needed.
- A story skipped this way is simply missing from the feed; no fallback headline is made from the post text (Bluesky post text is never used as a headline).
- No screen or interface text changes.
