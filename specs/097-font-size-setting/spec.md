# Feature Specification: Font size setting

**Feature Branch**: `097-font-size-setting`

**Created**: 2026-12-17

**Status**: Draft

**UI impact**: significant

**Input**: User description: "Add a font size option for reading. A simple slider with a few steps (a couple of options). It appears in two places: in Settings, and in the newsletter reader view's three-dot (⋯) menu at the top right. Needs mockups (Settings and the reader ⋯ menu)."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Make text easier to read while reading a newsletter (Priority: P1)

A reader opens a newsletter and the text is too small (or too large) for their eyes or screen. They open the ⋯ menu at the top right of the reading view, drag a simple slider with a few steps, and the text changes size straight away, in the newsletter and in the rest of the app, without leaving the page or losing their place.

**Why this priority**: This is the moment the need shows up, and it is the quickest route to a comfortable reading size.

**Independent Test**: Open any newsletter, open the ⋯ menu, move the slider one step up, and see the newsletter text and the app's own text grow; move it back and see them return.

**Acceptance Scenarios**:

1. **Given** a newsletter is open at the default size, **When** the reader opens the ⋯ menu and moves the slider to a larger step, **Then** the newsletter text and the app's own text (feed, menus, buttons) become larger at once and the menu shows which step is chosen.
2. **Given** the reader has chosen a smaller step, **When** they open a different newsletter, **Then** it also shows at that smaller size.
3. **Given** the ⋯ menu is open, **When** the reader closes it, **Then** the chosen size stays.

---

### User Story 2 - Set the size once in Settings (Priority: P2)

A reader goes to Settings and finds a "Font size" control next to the other display choices. It is the same slider with the same steps and a short sample of text showing how big each step is. Their choice applies to all text in the app, newsletters included.

**Why this priority**: It lets a reader pick a size before opening anything, and is where people look for display preferences.

**Independent Test**: Open Settings, move the slider, open a newsletter, and confirm it shows at the chosen size.

**Acceptance Scenarios**:

1. **Given** the reader is in Settings, **When** they move the font size slider, **Then** the sample text and the rest of the Settings screen change size at once and the choice is saved.
2. **Given** a size was chosen in the reading view's ⋯ menu, **When** the reader opens Settings, **Then** the slider shows that same step, and the reverse is also true.

---

### User Story 3 - The choice is remembered on each device (Priority: P3)

The font size is remembered on the device it was chosen on: after closing and reopening the app, the app and its newsletters open at the size chosen on that device. Each device keeps its own size, so a phone and a computer can differ.

**Why this priority**: It avoids resetting the size every visit, but the feature is useful before it works across devices.

**Independent Test**: Choose a size, reload the app, open a newsletter, and confirm the size is kept.

**Acceptance Scenarios**:

1. **Given** the reader chose a larger size, **When** they reload the app, **Then** the app and newsletters open at that size.
2. **Given** the reader chose a larger size on their phone, **When** they open the app on their computer, **Then** the computer still shows its own size (Default unless chosen there).

---

### Edge Cases

- Long outlet or sender names, headlines and button labels at Extra large: they wrap onto more lines instead of being cut off, and buttons and rows grow taller as needed.
- Bottom tabs on phones and the sidebar on computers at Extra large: labels stay fully visible, with every tap target at least 44 px.
- Screens with fixed-height parts (the feed header, the newsletter bar, banners, sheets and dialogs): nothing is clipped or overlaps at any step.
- A newsletter that sets its own tiny or fixed text sizes: the chosen step scales the whole newsletter proportionally, so relative sizes stay the same.
- Newsletters made of images only, or with images carrying text: images are not resized by this setting.
- A very wide email layout on a phone at the largest step: the text still wraps and the page never scrolls sideways.
- The saved value on the device is missing or unknown (a new install, cleared browser data): the default size is used.
- Public shared newsletter links (spec 057) opened by someone without an account follow the size saved on that visitor's device, or Default.
- E-reader mode: the slider works the same, and paging (turning pages instead of scrolling) recalculates for the new size, in the feed and in newsletters.
- Dark mode and light mode: the slider and its labels look right in both.

## Clarifications

### Session 2026-12-17

- Q: Should the font size be one setting across all your devices, or separate per device? → A: Separate per device (Chris): each device remembers its own size; nothing is saved to the account or database.
- Q: Which text should the slider resize? → A: The whole app's text, newsletters included (Chris).

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The app MUST offer a font size control that is a slider with a small, fixed number of steps (four: Small, Default, Large, Extra large), where Default is the size text has today.
- **FR-002**: The control MUST appear in Settings, in the Display area.
- **FR-003**: The control MUST also appear in the ⋯ menu at the top right of the newsletter reading view.
- **FR-004**: Both controls MUST show the same current step, and changing one MUST change the other without reloading.
- **FR-005**: Changing the step MUST resize the text immediately, without leaving the reading view and without losing the reader's scroll position or page.
- **FR-006**: The chosen step MUST apply to all of the app's own text (feed headlines, summaries and times, sidebar and tab labels, menus, buttons, Sources, Settings, Review newsletters, dialogs and notices) and to the text of every newsletter the reader opens, not only the current one.
- **FR-007**: The control MUST be usable with a keyboard and by touch, with each step reachable by arrow keys, and with a readable label announcing the step to a screen reader.
- **FR-008**: The chosen step MUST be remembered on the device it was chosen on, separately from other devices, and MUST NOT be saved to the reader's account.
- **FR-009**: Moving the slider inside the ⋯ menu MUST NOT close the menu.
- **FR-010**: Images inside a newsletter MUST NOT be resized by this setting (see also FR-014).
- **FR-011**: The Settings control MUST show a short sample line of text at the chosen size.
- **FR-013**: Layouts MUST adapt so that at every step no text is clipped, overlaps other content or forces sideways scrolling, and interactive targets stay at least 44 px.
- **FR-014**: Images, logos, icons and feed thumbnails MUST keep their size; only text scales.
- **FR-012**: Each step MUST work in light, dark and E-reader modes, and on phones, tablets and computers.

### Key Entities *(include if feature involves data)*

- **Font size step**: one of four named steps (Small, Default, Large, Extra large) a reader has chosen for the app's text and for newsletters; one value per device, kept on the device (nothing about it is sent to or stored on the server).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A reader can change the font size from inside an open newsletter in no more than three taps or clicks (open ⋯, move slider, close menu), and sees the result before closing the menu.
- **SC-002**: A reader can find and change the font size in Settings within two taps or clicks of the Settings screen.
- **SC-003**: The chosen size is still applied after reloading or reopening the app on the same device, and a second device is not affected by it.
- **SC-004**: At every step, in all three display modes and on phone and computer widths, on every screen, no text is clipped or overlapping and nothing scrolls sideways.
- **SC-005**: The Extra large step makes body text at least 40% larger than Default, and Small at least 10% smaller, so the difference is clearly visible.

## Assumptions

- Chris decided (Dec 17) the slider scales the whole app's text, newsletters included, not only newsletters.
- Four steps is the "couple of options" the request asks for; Default equals today's size, so no one sees a change until they use the control.
- The setting is per device (not per account, newsletter or sender). Signing out or in does not change it.
- News articles open at the publisher, so the setting does not apply to them. The device or browser's own text size setting is not changed; this one works on top of it.
- Signed-out pages (landing, sign in) follow the size saved on that device, or Default, because the setting lives on the device.
- Mockups of Settings, the reading view's ⋯ menu and the main screens (feed, Sources, Review newsletters) at Small and Extra large are made with the Claude Design tools in the Kinds design system and approved by Chris before any UI code (constitution VII).
- Spec 057's newsletter ⋯ menu is the base; this adds one row to it.
