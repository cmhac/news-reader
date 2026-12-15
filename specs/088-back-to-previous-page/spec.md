# Feature Specification: Back from a source returns to the previous page

**Feature Branch**: `088-back-to-previous-page`

**Created**: 2026-12-15

**Status**: Draft

**UI impact**: minor

**Input**: "Tap a source on the Sources page, then go back: it lands on the feed instead of the page I was on before. It should return to the previous page." (Chris, Dec 14, 2026, from trying the app; GitHub issue 162, labels feedback, ui, feed; Notion Dev board card, wave 3). Related: spec 048 (back button on a single-source feed) and spec 084 (Sources page and Discover flow).

## Clarifications

### Session 2026-12-15

- Q: When the reader uses the back button to return to Sources or Discover, should it step back in the browser history (removing the one-source feed step) or add a new step on top? → A: Step back, so the page they return to is the one already in the history and a system back afterwards goes to whatever was before it, never to the one-source feed (recommended answer, proposed by the thread; coordinator may overrule).

## Background

Spec 048 put a back button left of the source's name when the feed is filtered to one source. It always goes to the full feed, which is right when the reader narrowed the feed from the feed's own "Sources ▾" list, but wrong when the reader got there by tapping a source on the Sources page: they expect to land on Sources again. Since spec 084 the Sources page lists the outlets the reader follows and the newsletters, and a Discover flow (with an outlet request form) sits one step further out. A reader who opens a source from any of those pages should be able to return to that page with the same button.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Back from a source returns to Sources (Priority: P1)

A reader is on the Sources page and taps a followed outlet or a newsletter. The feed opens filtered to that source. They activate the back button left of the source's name and are on the Sources page again.

**Why this priority**: It is the whole report.

**Independent Test**: From Sources, open a followed outlet, activate the back button, and check that the Sources page is shown (not the feed). Repeat with a newsletter row.

**Acceptance Scenarios**:

1. **Given** the reader opened a followed outlet from the Sources page, **When** they activate the back button in the feed header, **Then** the Sources page is shown.
2. **Given** the reader opened a newsletter from the Sources page, **When** they activate the back button, **Then** the Sources page is shown.
3. **Given** the reader came back to Sources this way, **When** they look at the page, **Then** it shows the same content as before they left it, and the phone's or browser's own back does not return them to the one-source feed in a loop that traps them.

---

### User Story 2 - Back from a source opened through Discover returns to Discover (Priority: P1)

The Discover flow includes the outlet request form. When a request is sent (or the outlet already exists) the reader can open that outlet's feed. The back button there returns them to the page they came from, Discover.

**Independent Test**: From Discover, go through the request form to an outlet's feed, activate the back button, and check that Discover is shown.

**Acceptance Scenarios**:

1. **Given** the reader opened an outlet's feed from the request form that they reached from Discover, **When** they activate the back button, **Then** Discover is shown.
2. **Given** the reader opened an outlet's feed from the request form that they reached from Sources, **When** they activate the back button, **Then** the Sources page is shown.

---

### User Story 3 - Other routes keep going to the full feed (Priority: P2)

When the reader narrowed the feed to one source from the feed's own "Sources ▾" list, or opened a link straight to a one-source feed (a bookmark, a shared link, a reload with nothing before it), the back button keeps its spec 048 behavior and shows the full feed.

**Acceptance Scenarios**:

1. **Given** the reader chose a source in the feed's "Sources ▾" list, **When** they activate the back button, **Then** the full feed is shown.
2. **Given** the reader opened a one-source feed link directly, **When** they activate the back button, **Then** the full feed is shown.
3. **Given** the reader opened a source from Sources and then chose a different source in the feed's "Sources ▾" list, **When** they activate the back button, **Then** the full feed is shown (the list is a different route into the feed).

### Edge Cases

- The reader opens a source from Sources, opens a newsletter letter from that one-source feed, then goes back to the feed list: the back button still returns to Sources.
- The reader reloads the page on a one-source feed they opened from Sources: the back button still returns to Sources.
- The source list menu ("Sources ▾") is open when the back button is used: it closes and the previous page is shown.
- The name or label of the button does not change. It stays an icon-only chevron; its accessible name says where it goes ("Back to Sources", "Back to Discover", or "Back to all sources" for the full feed).
- Phone, tablet and desktop widths and light, dark and e-ink modes all look as in spec 048.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: When a one-source feed was opened from the Sources page (an outlet row or a newsletter row), the feed header's back button MUST show the Sources page.
- **FR-002**: When a one-source feed was opened from the outlet request form, the back button MUST show the page the request form was reached from (Discover or Sources).
- **FR-003**: When a one-source feed was reached any other way (the feed's "Sources ▾" list, a direct link, a reload with no remembered origin), the back button MUST show the full feed, as in spec 048.
- **FR-004**: The remembered origin MUST survive opening a newsletter letter from the one-source feed and coming back to the list, and a page reload on the one-source feed.
- **FR-005**: Using the back button to return to Sources or Discover MUST step back in the history rather than add a step, so the reader is not left in a loop: a system back right after it MUST NOT return them to the one-source feed they just left more than once, and the Sources page MUST NOT end up stacked twice in the history.
- **FR-006**: The back button's look and size (icon-only left chevron, ink, 44 by 44 px touch target, ink focus ring) MUST NOT change. Its accessible name MUST name the destination: "Back to Sources", "Back to Discover", or "Back to all sources".
- **FR-007**: The back button MUST close the "Sources ▾" menu if it is open.
- **FR-008**: No data or contract change is made; the remembered origin is not saved to the server.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: From a source opened on Sources, one tap on the back button returns to Sources in 100% of automated tests (outlet row, newsletter row, request-form route).
- **SC-002**: In the automated tests, every route into a one-source feed other than those pages still ends on the full feed.
- **SC-003**: The layout and accessibility checks report no new problems on the one-source feed in light, dark and e-ink modes.

## Assumptions

- The origin is remembered with the navigation itself (so it dies with the browser tab's history entry), not stored on the server or in settings.
- Choosing a different source from the feed's "Sources ▾" list resets the origin: that list is a different route into the feed.
- The spec 048 rule that the full feed shows no back button is unchanged.
- No new screens or mockups are needed: the only visible change is where the existing button goes and its accessible name, so mockups are not required for approval.
