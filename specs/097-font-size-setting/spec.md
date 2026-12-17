# Feature Specification: Font size setting

**Feature Branch**: `097-font-size-setting`

**Created**: 2026-12-17

**Status**: Draft

**UI impact**: significant

**Input**: User description: "Add a font size option for reading. A simple slider with a few steps (a couple of options). It appears in two places: in Settings, and in the newsletter reader view's three-dot (⋯) menu at the top right. Needs mockups (Settings and the reader ⋯ menu)."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Make newsletters easier to read while reading one (Priority: P1)

A reader opens a newsletter and the text is too small (or too large) for their eyes or screen. They open the ⋯ menu at the top right of the reading view, drag a simple slider with a few steps, and the newsletter text changes size straight away, without leaving the page or losing their place.

**Why this priority**: This is the moment the need shows up, and it is the quickest route to a comfortable reading size.

**Independent Test**: Open any newsletter, open the ⋯ menu, move the slider one step up, and see the newsletter text grow; move it back and see it return.

**Acceptance Scenarios**:

1. **Given** a newsletter is open at the default size, **When** the reader opens the ⋯ menu and moves the slider to a larger step, **Then** the newsletter text becomes larger at once and the menu shows which step is chosen.
2. **Given** the reader has chosen a smaller step, **When** they open a different newsletter, **Then** it also shows at that smaller size.
3. **Given** the ⋯ menu is open, **When** the reader closes it, **Then** the chosen size stays.

---

### User Story 2 - Set the size once in Settings (Priority: P2)

A reader goes to Settings and finds a "Font size" control next to the other display choices. It is the same slider with the same steps and a short sample of text showing how big each step is. Their choice applies everywhere they read newsletters.

**Why this priority**: It lets a reader pick a size before opening anything, and is where people look for display preferences.

**Independent Test**: Open Settings, move the slider, open a newsletter, and confirm it shows at the chosen size.

**Acceptance Scenarios**:

1. **Given** the reader is in Settings, **When** they move the font size slider, **Then** the sample text changes size at once and the choice is saved.
2. **Given** a size was chosen in the reading view's ⋯ menu, **When** the reader opens Settings, **Then** the slider shows that same step, and the reverse is also true.

---

### User Story 3 - The choice follows the reader (Priority: P3)

The font size is remembered: after closing and reopening the app, and on the reader's other devices once they are signed in, newsletters open at the size they chose, the same way the display mode (light, dark, E-reader) is remembered today.

**Why this priority**: It avoids resetting the size every visit, but the feature is useful before it works across devices.

**Independent Test**: Choose a size, reload the app, open a newsletter, and confirm the size is kept.

**Acceptance Scenarios**:

1. **Given** the reader chose a larger size, **When** they reload the app, **Then** newsletters open at that size.
2. **Given** the reader signs in on another device, **When** they open a newsletter there, **Then** it shows at their saved size.

---

### Edge Cases

- A newsletter that sets its own tiny or fixed text sizes: the chosen step scales the whole newsletter proportionally, so relative sizes stay the same.
- Newsletters made of images only, or with images carrying text: images are not resized by this setting.
- A very wide email layout on a phone at the largest step: the text still wraps and the page never scrolls sideways.
- The saved size cannot be stored to the account (offline or a failure): the size still applies on this device and is retried later, as the display mode already does.
- The reader's saved value is missing or unknown (for example a new account): the default size is used.
- Public shared newsletter links (spec 057) opened by someone without an account use the default size, since there is no saved choice.
- E-reader mode: the slider works the same, and paging (turning pages instead of scrolling) recalculates for the new size.
- Dark mode and light mode: the slider and its labels look right in both.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The app MUST offer a font size control that is a slider with a small, fixed number of steps (four: Small, Default, Large, Extra large), where Default is the size newsletters have today.
- **FR-002**: The control MUST appear in Settings, in the Display area.
- **FR-003**: The control MUST also appear in the ⋯ menu at the top right of the newsletter reading view.
- **FR-004**: Both controls MUST show the same current step, and changing one MUST change the other without reloading.
- **FR-005**: Changing the step MUST resize the newsletter text immediately, without leaving the reading view and without losing the reader's scroll position or page.
- **FR-006**: The chosen step MUST apply to every newsletter the reader opens, not only the current one.
- **FR-007**: The control MUST be usable with a keyboard and by touch, with each step reachable by arrow keys, and with a readable label announcing the step to a screen reader.
- **FR-008**: The chosen step MUST be remembered on the device and saved to the reader's account, the same way the display mode is, so it follows them to other devices.
- **FR-009**: Moving the slider inside the ⋯ menu MUST NOT close the menu.
- **FR-010**: Images inside a newsletter MUST NOT be resized by this setting.
- **FR-011**: The Settings control MUST show a short sample line of text at the chosen size.
- **FR-012**: Each step MUST work in light, dark and E-reader modes, and on phones, tablets and computers.

### Key Entities *(include if feature involves data)*

- **Font size step**: one of four named steps (Small, Default, Large, Extra large) a reader has chosen for reading newsletters; one value per reader, kept with their other display choices.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A reader can change the font size from inside an open newsletter in no more than three taps or clicks (open ⋯, move slider, close menu), and sees the result before closing the menu.
- **SC-002**: A reader can find and change the font size in Settings within two taps or clicks of the Settings screen.
- **SC-003**: The chosen size is still applied after reloading the app and after signing in on a second device.
- **SC-004**: At every step, in all three display modes and on phone and computer widths, no newsletter text is clipped and nothing scrolls sideways.
- **SC-005**: The Largest step makes body text at least 40% larger than Default, and the Smallest at least 10% smaller, so the difference is clearly visible.

## Assumptions

- The setting affects the text of newsletters in the reading view only; the feed list, menus and other app screens keep their current sizes (this can be widened in clarify).
- Four steps is the "couple of options" the request asks for; Default equals today's size, so no one sees a change until they use the control.
- The setting is per reader (not per newsletter or per sender).
- Saving to the account follows how the display mode is saved today; the exact storage is left to the plan.
- News articles open at the publisher, so the setting does not apply to them.
- Mockups of Settings and of the reading view's ⋯ menu are made with the Claude Design tools in the Kinds design system and approved by Chris before any UI code (constitution VII).
- Spec 057's newsletter ⋯ menu is the base; this adds one row to it.
