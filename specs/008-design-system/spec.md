# Feature Specification: Design system

**Feature Branch**: `008-design-system`

**Created**: 2026-12-08

**Status**: Draft (direction F "Kinds" chosen by Chris, Dec 9; awaiting spec approval)

**UI impact**: significant

**Input**: User description: "Design system: settle the news reader's visual direction with Chris as Design artifacts (type, colour, spacing, e-ink palette, core components: feed item in three kinds, source label, in-app web view frame, navigation, empty and error states; each in light, dark and e-ink at phone and desktop widths), then build it in packages/ui as design tokens (CSS custom properties theming Ionic) and React components, each with a Playwright snapshot page. Copies of the approved Design artifacts are exported to the feature's design/ folder. Chris approves the direction like a spec."

## Overview

Every screen of the news reader (accounts and sign-in, the feed, the in-app web view that opens articles, settings, and later the Gmail and Bluesky views) needs to look like one product on the web, iOS, Android and desktop. This feature decides how the app looks, then builds that decision once so later screens reuse it instead of re-deciding it.

It runs in two stages with a human checkpoint between them. First, the visual direction is settled as Design artifacts. Chris has chosen direction F, "Kinds" ([artifact](https://claude.ai/artifact/Qrouq6YTunuy2aFJWJMAEi)), after comparing eight explored systems; this spec is built around it. The artifact is the visual reference and this spec is the contract: it shows type, colour, spacing, the e-ink palette and the core components in light, dark and e-ink modes at phone and desktop widths. Chris approves the spec and the exported mockups the way he approves any spec; no UI code is written before then. Second, the approved system is built in `packages/ui` as design tokens and components, each with a snapshot page, and from then on `packages/ui` is the source of truth for how the app looks.

## The chosen direction ("Kinds")

- **Item shape follows the kind of source.** Articles are image cards with a serif headline. Newsletters and Bluesky items are plain text, flush left, with no box or frame, so a newsletter looks like any other item. Bluesky items are labelled "Bluesky", not "Post".
- **Time and source.** The time sits above the source label, coloured with the accent when the item is unread. Content is flush left with no empty gutter.
- **Unread and read.** An unread item has a side bar, a bold headline and an accent-coloured time. A read item keeps the same size and loses the emphasis, so the list never reflows.
- **Type.** Literata for headlines and reading text, Schibsted Grotesk for interface text and labels. Both are free and are bundled with the app.
- **Colour.** One cobalt accent: `#2543B8` in light mode and `#7F9BFF` in dark mode. Orange, vermilion and coral are never used as an accent. Light mode: ground `#F1F2EE`, ink `#141815`, secondary ink `#454B46`, meta `#5C645E`, line `#C9CEC8`. Dark mode is true black, ground `#000000`, with no blue or purple tint: ink `#F2F2EF`, secondary ink `#BEBEBA`, meta `#9A9A96`, line `#2A2A2A`. The accent marks unread state and nothing decorative.
- **E-ink.** Pure black and white. No grey, no tints, and colour never carries meaning.
- **Navigation.** Bottom tabs on a phone (Feed, Sources, Settings) and a left sidebar on desktop.
- **No article detail page.** Tapping a feed item opens the source page, or a newsletter's sanitized HTML, straight into an in-app web view with a minimal frame. The publisher's content is shown as it is and the original creator still gets the visit. Feed to content is one tap.

## Clarifications

### Session 2026-12-09 (before `/speckit-clarify`)

Decisions Chris made while reviewing the mockups. `/speckit-clarify` adds to this list.

- Direction: F "Kinds" is the chosen starting point, over A (Magazine) and B (hour groups), which were runners-up; the two earlier directions are dropped.
- Accent: cobalt. No orange, vermilion or coral. Alternates shown on the accent board (forest green, raspberry, ink only) are not chosen.
- Dark mode: true black, no blue or purple tint.
- Newsletters are not boxed; they look like any other item.
- Bluesky items are labelled "Bluesky", not "Post".
- No article detail page; tapping an item opens the source in an in-app web view with a minimal frame, one tap from the feed.

### Session 2026-12-09 (`/speckit-clarify`)

- Q: Keep the "remote images and trackers are off" strip above newsletters in the in-app view? → A: Handle it the way ordinary email does. Remote images and trackers are hidden until the reader approves loading them, with an "always for this sender" option that saves the choice (Chris, Dec 9). The strip was the mockup designer's addition; it stays only as this approval prompt, not as a permanent notice.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Chris settles the visual direction (Priority: P1)

Chris looks at concrete, side-by-side visual options for the app's type, colour, spacing and component feel, picks or adjusts one at a time, and ends up with one approved direction covering every core component in every mode and width.

**Why this priority**: Nothing else can start until the direction exists, and it is a matter of taste that only Chris can decide. It delivers value alone: the client and sign-in features can be mocked against it.

**Independent Test**: Open the Design artifacts for the direction. Each core component (feed item in its three kinds, source label, in-app web view frame, navigation, empty state, error state) is shown in light, dark and e-ink at phone and desktop widths, and Chris has recorded approval in the spec pull request.

**Acceptance Scenarios**:

1. **Given** an open visual choice (for example the type pairing), **When** the thread asks Chris, **Then** it shows at least two concrete rendered options of the real components, asks one question, and records the answer in the spec.
2. **Given** the full direction, **When** Chris opens the Design artifacts, **Then** every core component appears in light, dark and e-ink at phone and desktop widths, with realistic news content rather than placeholder text.
3. **Given** Chris asks for a change after seeing the artifacts, **When** the thread updates them, **Then** the exported copies in the feature's `design/` folder are refreshed and the README says what changed.
4. **Given** the direction is not yet approved, **When** anyone proposes starting component code, **Then** the work stops until Chris approves.

---

### User Story 2 - A reader sees the same look on every platform and mode (Priority: P1)

A reader opens any screen built from the system on web, phone or desktop, in light, dark or e-ink mode, and it reads as one coherent product: headlines are easy to scan, the source of each item is clear, unread items stand out, and nothing is clipped, low-contrast or broken.

**Why this priority**: The system exists to deliver this. The e-ink mode is a core promise of the product, not a later extra.

**Independent Test**: Open each component's snapshot page in all three modes at phone and desktop widths. The layout check, accessibility checks and Playwright snapshots pass, and the screens match the approved Design artifacts.

**Acceptance Scenarios**:

1. **Given** an article, a newsletter and a Bluesky item in the feed, **When** the list renders, **Then** the article is an image card, the other two are plain flush-left text with no box, and the Bluesky item is labelled "Bluesky".
2. **Given** an unread item and a read item, **When** they render, **Then** the unread one has a side bar, bold headline and accent-coloured time, the read one has the same size, and unread state is also clear in e-ink where no colour is used.
3. **Given** a feed item with a long headline, a long source name and no image, **When** it renders at phone width in each mode, **Then** the text wraps without clipping or overlap and the source label stays legible.
4. **Given** e-ink mode, **When** any component renders, **Then** it uses only the approved e-ink palette (high contrast, no reliance on colour to carry meaning, no subtle tints or shadows that wash out).
5. **Given** dark mode, **When** a reader moves between components, **Then** text and interactive elements meet the accessibility contrast checks.
6. **Given** the system's tokens, **When** an Ionic component is placed beside a system component, **Then** both draw from the same colours, type and spacing.

---

### User Story 3 - A reader opens an item in one tap (Priority: P1)

A reader taps a feed item and the source page, or a newsletter's sanitized HTML, opens directly inside the app in a web view with a minimal frame. The frame makes it clear the reader is still in the app. Links followed inside stay in the frame, and the reader can go back to the feed, step back and forward through pages, refresh, mark the item unread, or share it.

**Why this priority**: Chris rejected a detail page: feed to content must be one tap, and the publisher must still get the visit.

**Independent Test**: On the web view frame's snapshot page, check that every frame control is present in all three modes at both widths and that there is no intermediate detail screen between the feed item and the frame.

**Acceptance Scenarios**:

1. **Given** a feed item, **When** the reader taps it, **Then** the frame opens straight on the content with no screen in between.
2. **Given** the frame shows a page, **When** the reader follows a link on it, **Then** the new page loads in the same frame and the in-page back and forward controls reflect it.
3. **Given** the frame, **When** it renders, **Then** it shows a back-to-Feed control, a pill with the page's host and a lock for a secure page, refresh, in-page back and forward, mark unread and share, and nothing else of the app's own chrome over the content.
4. **Given** the frame is open on a newsletter, **When** it renders, **Then** the content is shown as the newsletter sent it, inside the same minimal frame.
5. **Given** a page fails to load, **When** the frame shows the error state, **Then** it says what happened and offers retry and open in browser.
6. **Given** a newsletter with remote images, **When** it opens, **Then** remote images and trackers are not loaded and a slim prompt above the content offers "Load images" for this issue and "Always for this sender".
7. **Given** the reader chooses "Always for this sender", **When** they open a later issue from that sender, **Then** its images load with no prompt; **and Given** a newsletter has no remote images, **Then** no prompt is shown.

---

### User Story 4 - A later feature builds a screen from the system (Priority: P2)

A developer or thread building sign-in or the client feed imports tokens and components from `packages/ui`, builds mockups from the same ones, and never invents new colours, font sizes or spacing values.

**Why this priority**: This is how the system pays off, but it needs Story 1 and the code first.

**Independent Test**: A sample screen assembled only from `packages/ui` renders correctly in all modes; a check fails when a screen uses a hard-coded colour or size instead of a token.

**Acceptance Scenarios**:

1. **Given** a screen that needs a feed list, **When** it is built from the system's components, **Then** it needs no component-specific styling for light, dark or e-ink.
2. **Given** a change to a token value, **When** the system is rebuilt, **Then** every component and snapshot page reflects it with no per-component edits.
3. **Given** a later thread needs a new shared component or token, **When** it asks, **Then** the change is a separate design-system feature, not an edit inside its own feature.

---

### Edge Cases

- A feed item has no image, a missing source name, or a headline longer than the screen allows.
- Text is set to the largest accessibility size, or the reader's device uses a different default font size.
- A reader's device is in dark mode but they chose e-ink in the app, or the reverse.
- Right-to-left or non-Latin headlines appear in the feed.
- Very narrow phones and very wide desktop windows, not only the two showcase widths.
- E-ink displays with slow refresh: no animation or transition that smears or leaves ghosting.
- A source's logo or colour clashes with the palette.
- A newsletter or Bluesky item has an image or very long text; a newsletter with no readable sender name.
- A page in the web view is wider than the screen, blocks framing, or never finishes loading.
- Empty and error states must read as calm and helpful, never alarming, and must say what the reader can do next.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The visual direction MUST be settled as Design artifacts that cover type, colour, spacing, the e-ink palette and the core components: feed item (in its three kinds: article, newsletter, Bluesky), source label, in-app web view frame, navigation, empty state and error state.
- **FR-002**: Every core component MUST be shown in light, dark and e-ink modes, at phone and desktop widths, using realistic news content.
- **FR-003**: Open visual choices MUST be put to Chris as concrete rendered options, one question at a time, and each decision MUST be recorded in the spec's Clarifications.
- **FR-004**: Copies of the approved Design artifacts MUST be exported to `specs/008-design-system/design/` with a README listing each screen, its artifact link, its image, and open questions.
- **FR-005**: No UI code MUST be written until Chris approves the spec and the Design artifacts.
- **FR-006**: The approved system MUST be built in `packages/ui` as design tokens, expressed as CSS custom properties that theme the Ionic components, and as React components.
- **FR-007**: Tokens MUST cover colour, type, spacing and the e-ink palette for all three modes, and no component MAY use a hard-coded colour, font size or spacing value outside the tokens.
- **FR-008**: Each component MUST have a snapshot page rendered in every mode at phone and desktop widths, covered by Playwright tests, the layout check and accessibility checks.
- **FR-009**: The e-ink mode MUST be usable without colour and without animation, and meaning MUST never depend on colour alone in any mode.
- **FR-010**: Components MUST scale with the reader's text-size setting without clipping or overlap.
- **FR-011**: The built components MUST match the approved Design artifacts; each difference MUST be fixed or recorded in the README as intended.
- **FR-012**: After this feature merges, `packages/ui` MUST be the source of truth for the app's look, and the design-mockups skill MUST direct later mockups to build from its tokens and components.
- **FR-013**: The system MUST NOT change the data contract, migrations or another feature's files.
- **FR-014**: Feed items MUST take their shape from the source kind: an image card for articles, and plain flush-left text with no box for newsletters and Bluesky items. Bluesky items MUST be labelled "Bluesky".
- **FR-015**: Each feed item MUST show its time above its source label. An unread item MUST show a side bar, a bold headline and an accent-coloured time; a read item MUST keep the same size and layout.
- **FR-016**: The system MUST NOT include an article detail page. Tapping a feed item MUST open its content in the in-app web view frame in one tap.
- **FR-017**: The in-app web view frame MUST be minimal and MUST provide back to Feed, a pill with the host and a secure-page lock, refresh, in-page back and forward, mark unread and share. Links followed inside the frame MUST stay in the frame.
- **FR-020**: For newsletters, the frame MUST hide remote images and trackers until the reader approves, offering "Load images" for the current issue and "Always for this sender". This feature builds the prompt and its states only; the stored per-sender choice and the loading behaviour belong to other features.
- **FR-018**: The system MUST NOT use orange, vermilion or coral as an accent or status colour, and dark mode MUST be true black with no blue or purple tint.
- **FR-019**: Navigation MUST be bottom tabs (Feed, Sources, Settings) at phone width and a left sidebar at desktop width.

### Key Entities

- **Design token**: A named value for colour, type, spacing or the e-ink palette, with a value per mode.
- **Mode**: One of light, dark or e-ink; each is a complete set of token values.
- **Component**: A reusable piece of interface (feed item, source label, in-app web view frame, navigation, empty state, error state) built from tokens.
- **Snapshot page**: A page that shows one component in every mode and width for review and automated checks.
- **Design artifact**: The approved visual mock of the direction, with its exported copy in the feature's `design/` folder.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Chris approves one visual direction, covering all core components in three modes at two widths, with every open choice decided and recorded.
- **SC-002**: 100% of the core components have a snapshot page in all three modes at both widths, and all pass the layout, accessibility and snapshot checks.
- **SC-003**: Every text and interactive element meets the accessibility contrast standard in light and dark, and e-ink mode meets a stricter high-contrast bar set in the plan.
- **SC-004**: A sample screen built only from the system renders correctly in all three modes with zero component-specific colour or size overrides.
- **SC-005**: Changing a token value updates every component with no per-component edits, shown by one snapshot update.
- **SC-006**: Chris compares the built snapshots with the approved artifacts and finds no unexplained differences.

## Assumptions

- Chris is available throughout the direction stage and answers one question at a time; the direction stage is the long pole and is not rushed.
- The client is an Ionic (React) app, so tokens theme Ionic through CSS custom properties, as the plan states.
- Design artifacts come from the account's Design type and can be created from a cloud thread, as the phase 0 experiments showed.
- E-ink mode is a first-class mode shipped in this feature, not a later add-on; its exact palette is decided with Chris.
- Fonts must be licensed for use in the app and bundled or self-hosted; free fonts are assumed unless Chris chooses otherwise.
- Saving the "always for this sender" choice needs a stored per-sender setting. The merged data contract (`newsletter_senders`) has none today, so that field is a contract change requested through the coordinator by the feature that wires the frame; this feature does not edit the contract (FR-013) and its snapshot page works from fixture state.
- The in-app web view's loading, sanitizing and security behaviour belong to the client feature; this feature designs and builds only its frame.
- Branding, a logo and app icons are out of scope; this feature covers the in-app look.
- Real screens (sign-in, the feed, settings) are out of scope; they are built by later features from this system.
- Animation and motion are minimal and can be switched off; detailed motion design is out of scope.
