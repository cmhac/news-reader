# Feature Specification: Compact layout for a phone held sideways

**Feature Branch**: `148-sideways-phone-layout`

**Created**: 2027-01-01

**Status**: Approved (Chris, Jan 1)

**UI impact**: significant

**Input**: User description: "On my Galaxy S24 Ultra, if I rotate the screen the app rotates when running in the PWA, and uses the desktop layout. But that layout doesn't work. For smaller horizontal screens we need a better, more compact layout" (Chris, Jan 1). Issue 272.

## Background

The app picks its layout from the width alone. A phone on its side is wide enough to count as a computer, so it gets the sidebar, a feed column and a reading pane side by side. On the Galaxy S24 Ultra that space is 832 points wide and 384 high, and the status and gesture bars leave about 340 of the height. The sidebar and an empty "Nothing selected" pane take half the width, the feed shows about one card, and an open newsletter gets a strip about 170 points wide.

On its side a phone has width to spare and very little height. This layout moves controls to the side and gives the height to what the reader is reading.

## Clarifications

### Session 2027-01-01

- Q: Approve the sideways phone layout, and where should newsletter buttons go? → A: Approved, with the buttons at the side (FR-009).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Read the feed sideways (Priority: P1)

A reader turns their phone on its side. The four places move to a narrow strip down the left. The feed takes all the remaining width, with each story's picture beside its text, so several stories fit.

**Why this priority**: The feed is the first screen, and the one Chris reported.

**Independent Test**: Open the sample app at 832 x 384 as a phone and scroll the feed.

**Acceptance Scenarios**:

1. **Given** a phone on its side, **When** the feed opens, **Then** there is no sidebar with the app's name, no "Nothing selected" pane, and the feed fills the width beside the strip.
2. **Given** a story or newsletter with a picture, **When** it shows in the feed, **Then** the picture is to the right of the text and never above it.
3. **Given** the feed, **When** the reader looks for the topic bar, **Then** it is along the bottom, as on an upright phone, and works the same way.
4. **Given** the feed, **When** the reader holds a card, **Then** its menu opens in two columns with every action visible without scrolling, at the default text size.
5. **Given** the feed, **When** the reader swipes a card or pulls down at the top, **Then** it hides or checks for new items as on an upright phone.

---

### User Story 2 - Read a newsletter sideways (Priority: P1)

A reader opens a newsletter with the phone on its side. It takes the whole screen. Back, Save and the ⋯ menu sit in a narrow strip at the left, so the newsletter gets the full height.

**Why this priority**: Reading a newsletter is unusable today in this position, and it is the best reason to turn the phone.

**Independent Test**: Open a sample newsletter at 832 x 384, scroll it, open its menu, search in it and go back.

**Acceptance Scenarios**:

1. **Given** a phone on its side, **When** a newsletter opens, **Then** neither the feed nor the four places show, and the newsletter has the full height between the phone's own bars.
2. **Given** an open newsletter, **When** the reader looks at its top, **Then** the sender, the date and the subject are there and scroll away with the text.
3. **Given** a newsletter with plain text, **When** it is shown, **Then** its text is in a centered column no wider than 640 points at the default text size.
4. **Given** an open newsletter, **When** the reader taps ⋯, **Then** the menu opens beside the strip, and all its actions and the text size slider are visible without scrolling at the default text size.
5. **Given** an open newsletter, **When** the reader picks Find, **Then** the search bar is above the newsletter and the strip stays.

---

### User Story 3 - Turn the phone without losing your place (Priority: P1)

A reader turns the phone while scrolling the feed or reading a newsletter, in either direction. They stay where they were.

**Why this priority**: Turning the phone happens mid-read, often by accident.

**Independent Test**: Scroll a newsletter halfway, turn the phone twice, and compare the text at the top of the screen.

**Acceptance Scenarios**:

1. **Given** an open newsletter scrolled partway, **When** the phone is turned, **Then** the newsletter stays open at the same part of the text.
2. **Given** a feed scrolled partway, **When** the phone is turned, **Then** the story that was at the top of the list is still on screen.
3. **Given** text typed in a search box or an open menu, **When** the phone is turned, **Then** the text and the menu are still there.

---

### User Story 4 - Use the other pages sideways (Priority: P2)

Sources, Discover, Review newsletters, Collections, Settings, Admin and a trend's page use the same strip and the full width beside it. Their contents don't change.

**Why this priority**: They are usable once the sidebar is gone, and are opened less often sideways.

**Independent Test**: Visit each page at 832 x 384 and check that nothing is cut off and every control can be reached.

**Acceptance Scenarios**:

1. **Given** a phone on its side, **When** the reader opens any of these pages, **Then** it shows the strip with the right place marked and no empty pane.
2. **Given** a page with a Back button, **When** it opens, **Then** Back is on the same line as the title.
3. **Given** a collection, **When** the reader opens a newsletter from it, **Then** it opens as in User Story 2 and Back returns to the collection.
4. **Given** the keyboard is open, **When** the reader types in a search box, **Then** the box stays visible and the layout doesn't change.

---

### User Story 5 - E-reader mode sideways (Priority: P3)

In E-reader mode, Newer and Older share one row with the topic bar, so each page holds at least one whole story.

**Why this priority**: E-readers the size of a phone exist, and two rows of controls would leave too little height.

**Independent Test**: Turn on E-reader mode at 832 x 384 and turn through the feed and a newsletter.

**Acceptance Scenarios**:

1. **Given** E-reader mode on a phone on its side, **When** the reader turns through the feed, **Then** no story is cut off at the bottom of a page.
2. **Given** a trend card, **When** it shows on a page, **Then** it lists as many of its articles as fit, at least one, and the row to all of them.

### Edge Cases

- Tablets, computers and a computer window made short or narrow keep today's layout. An unfolded foldable counts as a tablet, and a folded one as a phone.
- A tablet on its side with the keyboard open stays a tablet, although the space left is short.
- An upright phone with the keyboard open keeps the upright layout, although the space left can be wider than it is high.
- Small phones, such as 667 x 375, get this layout too. Today they get the upright layout with its bottom tabs, which take height they don't have.
- The camera cutout can be on either side. Nothing that can be tapped or read goes under it, and the strip stays on the left.
- At the largest text size the strip grows to fit its labels. Menus scroll if their actions no longer fit.
- Two apps sharing the screen: the layout follows the space News reader has, so a part that is taller than it is wide gets the upright layout.
- Setup, the front page, sign-in, Privacy and shared newsletter pages have no sidebar or panes today. They keep their layout, and are checked sideways for anything cut off.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The app MUST use the sideways layout when the device is a phone (the short side of its screen is under 600 points) and the app's own space is wider than it is high and at least 480 points wide.
- **FR-002**: The app MUST keep today's layouts on every other device and position, with no visible change.
- **FR-003**: The sideways layout MUST show Feed, Sources, Collections and Settings in a strip down the left, with the same icons, labels, badge and current-place mark as the bottom tabs.
- **FR-004**: The sideways layout MUST NOT show the app's name, the sidebar's Sign out link (it is in Settings) or an empty reading pane.
- **FR-005**: Feed cards MUST show their picture beside the text, at one size for large and small cards, with the large card's headline at the normal size.
- **FR-006**: The feed's title and the line under it MUST share one line, and section headings and the space around cards MUST be tighter than upright.
- **FR-007**: Notices above the feed MUST put their button beside the text, so a notice is at most three lines high at the default text size.
- **FR-008**: The topic bar MUST be at the bottom of the feed.
- **FR-009**: An open newsletter MUST take the whole screen, with Back at the top of a strip on the left and Save and ⋯ at its bottom.
- **FR-010**: The newsletter's heading MUST include the sender's name, since the strip has no room for it.
- **FR-011**: A newsletter's text MUST be in a centered column of at most 640 points at the default text size, growing with the newsletter's text size. A newsletter with its own wider design MUST fit the width without scrolling sideways.
- **FR-012**: The card menu and the newsletter menu MUST use two columns, in the same reading order as today.
- **FR-013**: Turning the phone MUST keep the open page, newsletter, menu and typed text, and the reader's place in the feed and the newsletter. It MUST NOT mark anything read or count as scrolling.
- **FR-014**: Opening the keyboard MUST NOT switch between layouts on any device.
- **FR-015**: Everything that can be tapped MUST stay at least 44 points in each direction, and nothing may sit under the camera cutout, the status bar or the gesture bar.
- **FR-016**: In E-reader mode, Newer, Older and the topic bar MUST share one row, and every page MUST show whole items only. The page number stays available to screen readers.
- **FR-017**: The layout MUST work in light, dark and E-reader modes, and in the browser, the installed app and the Android and iPhone apps.
- **FR-018**: This feature MUST NOT add or change any words in the interface.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: At 832 x 384, the feed uses at least 85% of the width, up from half.
- **SC-002**: At 832 x 384 and the default text size, at least two whole newsletter cards fit on screen once the reader has scrolled past the top, up from one or fewer.
- **SC-003**: At 832 x 384, an open newsletter gets at least 85% of the width and all the height between the phone's bars, up from about 20% of the width.
- **SC-004**: After turning the phone and back, the same text is at the top of an open newsletter, within one screen of height.
- **SC-005**: On an upright phone, a tablet in both positions and a computer, every existing layout and screen check passes unchanged.
- **SC-006**: No content is cut off or overlapping on any main page at 667 x 375, 832 x 384 and 932 x 430.

## Assumptions

- The app keeps turning with the phone. Locking it upright would be simpler, but Chris asked for a better layout.
- Reading the feed and a newsletter side by side doesn't fit: each would get under 400 points.
- The Galaxy S24 Ultra's size was worked out from Chris's screenshot (2340 x 1080 pixels at 2.8125 pixels per point).
- Spec 147 is changing the newsletter part of the feed at the same time. This feature changes how cards are laid out, not which ones show or where.
