# Feature Specification: Newsletter text size per newsletter

**Feature Branch**: `114-newsletter-text-size`

**Created**: 2026-12-22

**Status**: Approved (Chris asked for it to be implemented now, Dec 22)

**UI impact**: minor

**Input**: User description: "Make the font size adjustment in newsletter reader per-newsletter, and the one in settings only affect the UI text not newsletter content."

This changes the font size setting from spec 097, where one value sized both the app's text and every newsletter.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Each newsletter keeps its own text size (Priority: P1)

One newsletter is set in tiny type and another in large type. The reader opens the first, uses the ⋯ menu to make it bigger, and every issue of that newsletter opens at that size from then on. Other newsletters and the rest of the app stay as they were.

**Why this priority**: It is the main ask.

**Independent Test**: Change the size in one newsletter, open another issue of it (same size), then a different newsletter (unchanged) and the feed (unchanged).

**Acceptance Scenarios**:

1. **Given** a newsletter is open at Default, **When** the reader picks Large in the ⋯ menu, **Then** that newsletter's text grows at once, keeping their place, and the app's own text does not change.
2. **Given** the reader picked Large for a newsletter, **When** they open another issue from the same newsletter, **Then** it shows at Large.
3. **Given** the reader picked Large for a newsletter, **When** they open a different newsletter, **Then** it shows at that newsletter's own size, Default if never changed.

---

### User Story 2 - The Settings size changes only the app's text (Priority: P1)

The reader changes Font size in Settings. The feed, menus and other screens resize. Newsletter content does not.

**Why this priority**: Without it the two controls would still fight each other.

**Independent Test**: Set Extra large in Settings, open a newsletter never adjusted, and see the email at its normal size while the app around it is large.

**Acceptance Scenarios**:

1. **Given** Extra large in Settings, **When** the reader opens a newsletter they never adjusted, **Then** the email's text is at Default and the app's own text is Extra large.
2. **Given** a newsletter was set to Small in its ⋯ menu, **When** the reader changes the Settings size, **Then** that newsletter stays at Small.
3. **Given** the reader is in Settings, **When** they look at Font size, **Then** it says it changes the app's text and that newsletters are sized from their ⋯ menu.

### Edge Cases

- The date and subject the app shows above a letter (on phones inside the scrolling letter, on computers above it) are the app's own text and follow Settings.
- A device that already had a non-default size from before this change: the app keeps it; every newsletter starts at Default. Nothing is carried over.
- A newsletter whose sender cannot be identified remembers its size for that one issue.
- A saved value that is missing, unreadable or unknown means Default. If the device refuses storage, the size still applies while the newsletter is open.
- Public shared newsletter pages show the email at its normal size, whatever the visitor's app size.
- E-reader mode: changing the size lays the pages out again and keeps the reader's place.
- Images are never resized.

## Clarifications

### Session 2026-12-22

- No questions were needed. "Per newsletter" is read as per publication (the sender), across all its issues, not per single issue. Chris can correct this.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The text size chosen in the reading view's ⋯ menu MUST apply only to the email content of that newsletter (all issues from the same sender).
- **FR-002**: It MUST be remembered on the device, per newsletter, and MUST NOT be saved to the account.
- **FR-003**: A newsletter never adjusted MUST show at Default, whatever the Settings size.
- **FR-004**: The Settings size MUST apply to all of the app's own text, including the sender, date, subject, menus and bars around and above a newsletter, and MUST NOT change email content.
- **FR-005**: The ⋯ menu slider MUST show this newsletter's size and be labelled so it is clear it applies to this newsletter only.
- **FR-006**: The Settings control MUST say it sizes the app's text and that newsletters are sized from their ⋯ menu.
- **FR-007**: Changing a newsletter's size MUST take effect at once and keep the reader's scroll position or page.
- **FR-008**: The four steps (Small, Default, Large, Extra large) are unchanged from spec 097.

### Key Entities *(include if feature involves data)*

- **Newsletter text size**: one step per newsletter (sender) per device. Only non-default choices are kept.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Changing one newsletter's size changes nothing in any other newsletter or app screen.
- **SC-002**: Changing the Settings size changes no email content.
- **SC-003**: A newsletter's size is still applied after reopening the app on that device.

## Assumptions

- Spec 097's steps, slider, per-device storage and accessibility behaviour carry over.
- No new screens or layout changes, so no mockups; the pull request carries recordings.
