# Feature Specification: Design system

**Feature Branch**: `008-design-system`

**Created**: 2026-12-08

**Status**: Draft

**UI impact**: significant

**Input**: User description: "Design system: settle the news reader's visual direction with Chris as Design artifacts (type, colour, spacing, e-ink palette, core components: feed item, article header, source label, navigation, empty and error states; each in light, dark and e-ink at phone and desktop widths), then build it in packages/ui as design tokens (CSS custom properties theming Ionic) and React components, each with a Playwright snapshot page. Copies of the approved Design artifacts are exported to the feature's design/ folder. Chris approves the direction like a spec."

## Overview

Every screen of the news reader (accounts and sign-in, the feed, the article opening flow, settings, and later the Gmail and Bluesky views) needs to look like one product on the web, iOS, Android and desktop. This feature decides how the app looks, then builds that decision once so later screens reuse it instead of re-deciding it.

It runs in two stages with a human checkpoint between them. First, Chris and the thread settle the visual direction as Design artifacts: type, colour, spacing, the e-ink palette and the core components, each shown in light, dark and e-ink modes at phone and desktop widths. Chris approves that direction the way he approves a spec; no UI code is written before then. Second, the approved system is built in `packages/ui` as design tokens and components, each with a snapshot page, and from then on `packages/ui` is the source of truth for how the app looks.

This feature needs more of Chris's involvement than earlier ones. Taste cannot be guessed, so the thread brings concrete visual options early and often, one question at a time.

## Clarifications

(None yet. `/speckit-clarify` records Chris's visual decisions here, one at a time.)

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Chris settles the visual direction (Priority: P1)

Chris looks at concrete, side-by-side visual options for the app's type, colour, spacing and component feel, picks or adjusts one at a time, and ends up with one approved direction covering every core component in every mode and width.

**Why this priority**: Nothing else can start until the direction exists, and it is a matter of taste that only Chris can decide. It delivers value alone: the client and sign-in features can be mocked against it.

**Independent Test**: Open the Design artifacts for the direction. Each core component (feed item, article header, source label, navigation, empty state, error state) is shown in light, dark and e-ink at phone and desktop widths, and Chris has recorded approval in the spec pull request.

**Acceptance Scenarios**:

1. **Given** an open visual choice (for example the type pairing), **When** the thread asks Chris, **Then** it shows at least two concrete rendered options of the real components, asks one question, and records the answer in the spec.
2. **Given** the full direction, **When** Chris opens the Design artifacts, **Then** every core component appears in light, dark and e-ink at phone and desktop widths, with realistic news content rather than placeholder text.
3. **Given** Chris asks for a change after seeing the artifacts, **When** the thread updates them, **Then** the exported copies in the feature's `design/` folder are refreshed and the README says what changed.
4. **Given** the direction is not yet approved, **When** anyone proposes starting component code, **Then** the work stops until Chris approves.

---

### User Story 2 - A reader sees the same look on every platform and mode (Priority: P1)

A reader opens any screen built from the system on web, phone or desktop, in light, dark or e-ink mode, and it reads as one coherent product: headlines are easy to scan, the source of each item is clear, and nothing is clipped, low-contrast or broken.

**Why this priority**: The system exists to deliver this. The e-ink mode is a core promise of the product, not a later extra.

**Independent Test**: Open each component's snapshot page in all three modes at phone and desktop widths. The layout check, accessibility checks and Playwright snapshots pass, and the screens match the approved Design artifacts.

**Acceptance Scenarios**:

1. **Given** a feed item with a long headline, a long source name and no image, **When** it renders at phone width in each mode, **Then** the text wraps without clipping or overlap and the source label stays legible.
2. **Given** e-ink mode, **When** any component renders, **Then** it uses only the approved e-ink palette (high contrast, no reliance on colour to carry meaning, no subtle tints or shadows that wash out).
3. **Given** dark mode, **When** a reader moves between components, **Then** text and interactive elements meet the accessibility contrast checks.
4. **Given** the system's tokens, **When** an Ionic component is placed beside a system component, **Then** both draw from the same colours, type and spacing.

---

### User Story 3 - A later feature builds a screen from the system (Priority: P2)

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
- Empty and error states must read as calm and helpful, never alarming, and must say what the reader can do next.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The visual direction MUST be settled as Design artifacts that cover type, colour, spacing, the e-ink palette and the core components: feed item, article header, source label, navigation, empty state and error state.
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

### Key Entities

- **Design token**: A named value for colour, type, spacing or the e-ink palette, with a value per mode.
- **Mode**: One of light, dark or e-ink; each is a complete set of token values.
- **Component**: A reusable piece of interface (feed item, article header, source label, navigation, empty state, error state) built from tokens.
- **Snapshot page**: A page that shows one component in every mode and width for review and automated checks.
- **Design artifact**: The approved visual mock of the direction, with its exported copy in the feature's `design/` folder.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Chris approves one visual direction, covering all six core components in three modes at two widths, with every open choice decided and recorded.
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
- Branding, a logo and app icons are out of scope; this feature covers the in-app look.
- Real screens (sign-in, the feed, settings) are out of scope; they are built by later features from this system.
- Animation and motion are minimal and can be switched off; detailed motion design is out of scope.
