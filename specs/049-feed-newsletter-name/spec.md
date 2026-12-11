# Feature Specification: Newsletter name without the "Letter" label in the feed

**Feature Branch**: `049-feed-newsletter-name`

**Created**: 2026-12-11

**Status**: Approved

**UI impact**: minor

**Input**: User description: "in the feed, instead of saying "Letter" next to the name of a newsletter, just remove it and present the name of the source like we do for outlets. we have the colors to distinguish" (Chris, Dec 11, 2026, from trying the app; issue #90, labels feedback, ui, feed, newsletters)

**Mockups**: [design/README.md](design/README.md)

## Background

Each feed card has a source line above the headline. For news it shows the outlet's name ("The Atlantic · 9 min"). For a newsletter it shows "Letter · " followed by the newsletter's name ("Letter · Platformer"). Since spec 038, item types have their own colors on unread cards (the unread bar and time) and each card carries a small logo, an initials monogram on a newsletter-tinted circle for newsletters. Chris finds the "Letter" word redundant and wants newsletter cards to show only the name, like outlets.

## Clarifications

### Session 2026-12-11

- Q: Once "Letter ·" is gone, should newsletter cards keep a screen-reader-only "Newsletter" cue? → A: Yes. A visually hidden "Newsletter" is announced before the name; nothing visible changes (coordinator, for Chris, UI phase mandate).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Newsletter cards show just the newsletter's name (Priority: P1)

A reader scrolls the feed. A newsletter card's source line reads only the newsletter's name, for example "Platformer", in the same style and position as an outlet's name on a news card. The word "Letter" and its separator dot no longer appear anywhere on feed cards.

**Why this priority**: It is the whole request.

**Independent Test**: Open the feed with at least one newsletter and one news item and check that the newsletter's source line is exactly its name, with no "Letter" text, and is styled like the outlet name on the news card.

**Acceptance Scenarios**:

1. **Given** an unread newsletter from "Platformer" in the feed, **When** the reader looks at its card, **Then** the source line reads "Platformer" and nothing else.
2. **Given** a read newsletter, **When** the reader looks at its card, **Then** the source line also reads only the name.
3. **Given** news and Bluesky cards in the same feed, **When** the reader looks at them, **Then** they are unchanged (outlet name with reading time; "Bluesky · @handle").

---

### User Story 2 - Screen reader users still hear that an item is a newsletter (Priority: P2)

A reader using a screen reader moves through the feed. Colors and the logo tint are not announced, so without the visible label they could not tell a newsletter from a news item. Newsletter cards therefore keep a cue that only screen readers announce, "Newsletter", before the name, the same way cards already announce "Unread".

**Why this priority**: Accessibility follow-on of removing the only text that said what the item is.

**Independent Test**: Read a newsletter card's accessible name and check whether it says the item is a newsletter.

**Acceptance Scenarios**:

1. **Given** a newsletter card, **When** a screen reader reads it, **Then** it hears "Newsletter" before the newsletter's name, while the visible source line still shows only the name.
2. **Given** a news or Bluesky card, **When** a screen reader reads it, **Then** it hears no "Newsletter" cue.

### Edge Cases

- A newsletter whose name itself contains the word "Letter" (for example "Morning Letter") keeps its full name; only the prefix label goes.
- A newsletter with no logo shown keeps just the name, like an outlet with no logo.
- E-ink mode and read items show no type colors (spec 038), so newsletter and news cards there differ only by the logo monogram, the reading time on news, and the newsletter card's layout (no picture). This is accepted as Chris's choice.
- A long newsletter name truncates or wraps the same way a long outlet name does.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The feed card source line for a newsletter MUST show only the newsletter's name, with no "Letter" word and no separator before the name.
- **FR-002**: The newsletter name MUST use the same text style and position as an outlet's name on a news card.
- **FR-003**: News and Bluesky card source lines MUST be unchanged.
- **FR-004**: The item-type colors and logos from spec 038 MUST be unchanged.
- **FR-005**: Newsletter cards MUST include the word "Newsletter" before the name for screen readers only; it MUST NOT be visible. News and Bluesky cards MUST NOT carry it.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: No feed card in any mode (light, dark, e-ink) shows the word "Letter" as a label.
- **SC-004**: A screen reader announces "Newsletter" on 100% of newsletter cards and on no other card.
- **SC-002**: On a feed with news and newsletters, a newsletter's source line text equals its name exactly in 100% of cards.
- **SC-003**: No layout, overlap or accessibility check regresses on the feed screen.

## Assumptions

- Only the feed cards change. The newsletter reading view, the Sources and Senders pages and the feed filter menu already show plain names and are out of scope.
- No data or contract change: the name shown is the newsletter name the feed already receives.
- The issue is #90.
