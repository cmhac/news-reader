# Feature Specification: Feed never scrolls sideways

**Feature Branch**: `045-feed-sideways-scroll`

**Created**: 2026-12-11

**Status**: Approved by the coordinator (UI phase mandate), Dec 11, 2026

**UI impact**: minor

<!--
  UI impact: does this feature change what any screen shows?
  none: no. minor: yes, small (no new screen). significant: new screens or a visible redesign;
  mockups (Design artifacts) must be exported to specs/NNN-slug/design/ with a README.md and approved
  by Chris before any UI code is written. `pnpm gate spec-check` enforces this.
-->

**Input**: User description: "Fix sideways scrolling in the feed (GitHub issue #81). Chris found the feed column scrolls horizontally on desktop and phone, shifting cards left and cutting off text. Root cause: feed item preview text, the link card host and title, and the source name line have no wrapping rule for long unbroken words, so a newsletter preview containing a long URL (dev data has URLs up to 132 characters) widens the feed (a 416 px column became 852 px wide). Fix: long words and URLs in feed item text wrap inside the column so the feed never scrolls sideways, in light, dark and e-ink, at phone and desktop widths. No clipping or hiding of content. Regression test at phone and desktop widths in all three modes. Small change; another feature (spec 043) edits the feed in parallel, so keep the change confined to the feed item's own styles and a new UI test."

## Background

Chris reported (issue #81, with a screenshot) that the feed can be dragged or scrolled to the right on desktop and on his phone. The cards shift left and the start of every headline and preview is cut off.

Investigation on Dec 11, 2026: the feed's own text has no rule for breaking very long words. Several newsletters on dev begin their preview with "View this post on the web at" followed by a long link (up to 132 characters with no spaces). A single such preview makes the feed's content wider than the column, and the column then scrolls sideways. With the same test feed, inserting one such preview widened the scrolling area from 416 px to 852 px on desktop and from 412 px to 852 px on a phone. Headlines already break long words; the preview line under the headline, the link card under a Bluesky post, and the source name line do not.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - The feed stays put sideways (Priority: P1)

A reader scrolls the feed on a phone or desktop. Whatever the items say, including newsletters whose preview starts with a long link, the feed only scrolls up and down. Every card is fully visible from its left edge to its right edge, and long links wrap onto the next line inside the card.

**Why this priority**: This is the bug Chris hit. A feed that slides sideways hides the start of every line and makes the app feel broken.

**Independent Test**: Load the feed with an item whose preview, source name, link card and headline each contain a 150-character unbroken string, at phone and desktop widths, in light, dark and e-ink. The feed's scrolling area is never wider than its visible width, and the long string is fully readable, wrapped inside the card.

**Acceptance Scenarios**:

1. **Given** a newsletter whose preview contains a 132-character link, **When** the reader opens the feed on a phone, **Then** the feed cannot be scrolled sideways and the link wraps within the card.
2. **Given** the same item, **When** the reader opens the feed on a wide desktop window, **Then** the feed column cannot be scrolled sideways and the reading pane is unaffected.
3. **Given** any display mode (light, dark, e-ink), **When** the feed shows such an item, **Then** the outcome is the same as above.
4. **Given** a Bluesky post with a link card whose site name or title is one long unbroken string, or a source with a very long unbroken name, **When** it appears in the feed, **Then** that text wraps inside the card too.

### Edge Cases

- Text that is one unbroken run longer than the column (a long link, a long hashtag, a long name) breaks at any character so it fits; ordinary words still break only between words.
- Right-to-left text in a preview wraps the same way.
- A thumbnail beside a headline keeps its fixed size; only the text next to it wraps.
- Nothing is clipped, hidden or cut off with an ellipsis to achieve this: every character stays visible.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The feed MUST never be wider than its column: at phone and desktop widths, in light, dark and e-ink, its scrolling area's content width MUST equal its visible width, whatever text the items contain.
- **FR-002**: Every text part of a feed item (time, source name line, headline, preview, link card site name and title) MUST wrap an unbroken run of text that is longer than the available width, breaking it at any character, so all of it stays visible inside the card.
- **FR-003**: The fix MUST NOT clip, hide, truncate or ellipsize any feed text, and MUST NOT hide sideways overflow on the feed or any of its containers to mask the problem.
- **FR-004**: Ordinary text with normal word lengths MUST look exactly as it does today (same line breaks, sizes and spacing).
- **FR-005**: An automated check MUST fail if any feed item text can again widen the feed, covering phone and desktop widths and all three display modes, and the existing accessibility checks on the feed MUST still pass.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: With items containing 150-character unbroken strings in every text part, the feed can be scrolled sideways by 0 pixels at phone and desktop widths in all three display modes.
- **SC-002**: The text of every feed item is fully visible: no character of it lies outside the feed column.
- **SC-003**: Feed screens with ordinary items look the same before and after the change in a side-by-side review.

## Assumptions

- The other screens with lists (Sources, senders, Settings) are not part of the report and are not changed here; the new check covers the feed only.
- The newsletter reading pane renders the newsletter's own HTML in a frame and is out of scope.
- Spec 043 (pin newsletters, hide feed items) edits the feed screen in parallel; this feature changes only the feed item's own styles and adds a new test file, so the two do not overlap.
- No design token, contract or database change.
