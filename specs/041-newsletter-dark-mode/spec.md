# Feature Specification: Dark mode for newsletters

**Feature Branch**: `041-newsletter-dark-mode`

**Created**: 2026-12-11

**Status**: Approved (Chris, Dec 11, 2026, decision card: plan and build; coordinator approved the spec and mockups and answered clarify)

**UI impact**: significant

<!--
  UI impact: does this feature change what any screen shows?
  none: no. minor: yes, small (no new screen). significant: new screens or a visible redesign;
  mockups (Design artifacts) must be exported to specs/NNN-slug/design/ with a README.md and approved
  by Chris before any UI code is written. `pnpm gate spec-check` enforces this.
-->

**Input**: User description: "Dark mode for newsletters (GitHub issue #59, feature G). Today, in the app's dark mode, newsletters still render on a white (or tan etc.) background because each email sets its own colors, which overrides the frame's dark paper; some text ends up white-on-white or dark-on-black. Wanted: when the app is in dark mode, every newsletter is shown in a true-black dark rendering automatically, with no reader action and no toggle. Chris chose the approach on Dec 11 (decision card, after a spike recorded on real dev newsletters: https://claude.ai/artifact/6zVP9ESohuNwgg5Mq4Lvd3): our own color rewrite done while the newsletter is cleaned for the sandboxed frame (apps/client/src/feed/newsletterHtml.ts), NOT the Dark Reader library, so the frame stays script-free and the result is the same on web, desktop and phone shells. Rewrite rules: light backgrounds become black or near black (pure #000 for white/near-neutral), dark backgrounds stay dark; dark text becomes light with at least 4.5:1 contrast on its new background, light text stays; borders and rules become dark grey that still shows; hues are kept (dimmed) so colored sections remain distinguishable; links keep their hue but stay readable. Applies to inline styles, legacy color attributes (bgcolor, color, text, link, bordercolor), and the email's own style blocks. The frame paper in dark mode becomes #000 (today #121212) to match the app's true-black ground. Light mode and e-ink mode stay exactly as today (e-ink pure black on white). Pictures are left as sent (dark logos on transparent images may be faint; open question whether to dim pictures slightly in dark mode). Must keep the existing `:root{color-scheme:...}` line added by spec 034, and the letter head added by spec 039. Never use the app accent color (spec 038 retires it); use ink. Switching the app between modes while a letter is open re-renders it in the new mode. Fast enough not to delay opening a letter noticeably. Tests: unit tests for the color rules and fixture tests modeled on common newsletter builders (Substack, Mailchimp, beehiiv, Axios-style tables) with synthetic content (never commit real mail)."

## Background

Facts this spec builds on:

1. Chris, Dec 11, 2026 (issue #59): in dark mode newsletters still show on a white background, and "having it be on a white background is killing me". He asked for dynamic dark mode for newsletters, with a library if one fits, or our own if needed.
2. How it looks today: in dark mode the app gives the newsletter frame dark paper and light text, but most newsletters set their own background and text colors, and those win. On the 8 approved newsletters on dev (5 senders), most still showed as a white or tan block. Some text became unreadable: white bold headings on the letter's white background (Cautious Optimism), dark grey text on the black frame (Dwarkesh Patel).
3. The newsletter frame never runs scripts: newsletters are cleaned before they are shown, and the frame allows no scripts at all (specs 025 and 033).
4. Spike, Dec 11, 2026 (https://claude.ai/artifact/6zVP9ESohuNwgg5Mq4Lvd3): the same 8 newsletters recorded three ways side by side: as today; with the Dark Reader library (which has to run as a script inside the letter); and with our own color rewrite done while the letter is cleaned. The library and the rewrite looked nearly the same. Chris chose our own rewrite (decision card, 19:50 UTC).
5. Neither approach changes pictures: a white chart stays bright, a dark logo on a see-through picture can almost vanish on black, and buttons that are pictures stay as drawn.
6. The design system (spec 008, Kinds): dark mode is true black, with no blue or purple tint. E-ink mode is pure black and white. Spec 038 retires the app-wide accent color; ink is used instead.

## Clarifications

### Session 2026-12-11

- Q: Which tool should newsletter dark mode use? → A: Our own color rewrite while the letter is cleaned, not the Dark Reader library (Chris, decision card, before specify).
- Q: Should pictures be dimmed in dark mode? → A: Yes, slightly: pictures show at about 90% brightness in dark mode, so white charts and picture buttons glare less (coordinator).
- Q: Should pale colored backgrounds keep a faint hint of their hue, or all go to neutral black? → A: Keep a faint hint of their hue (coordinator).
- Q: Should strongly colored buttons and badges keep their color, or go dark like other backgrounds? → A: Keep their color, darkened enough for light text on them (coordinator).
- Q: When a newsletter ships its own dark-mode styles, do we still apply our rewrite? → A: Yes, always ours, so every letter gets true black and the same contrast rules (coordinator).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Read a newsletter in dark mode without a white block (Priority: P1)

The reader uses the app in dark mode (chosen in the app, or following the device). They open a newsletter. It shows on true black like the rest of the app: its white or pale backgrounds are black, its dark text is light and easy to read, its colored sections keep a dim version of their color, and its links keep their color while staying readable. Nothing needs to be turned on.

**Why this priority**: This is issue #59; it is the reason for the feature.

**Independent Test**: In dark mode, open each synthetic test newsletter (one per common newsletter builder) and the approved dev newsletters; check that no large light area remains behind text and that all text meets the contrast rule.

**Acceptance Scenarios**:

1. **Given** dark mode and a newsletter with a white background and dark text, **When** it opens, **Then** its background is pure black (#000) and its text is light, with a contrast of at least 4.5:1.
2. **Given** dark mode and a newsletter with a colored background (for example tan or pale blue), **When** it opens, **Then** that area becomes a very dark shade that keeps a hint of its hue, and the text on it is light.
3. **Given** dark mode and a newsletter section that is already dark with light text (for example a black header), **When** it opens, **Then** that section stays dark and its text stays light.
4. **Given** dark mode and a newsletter with colored links, **When** it opens, **Then** the links keep their hue and meet 4.5:1 contrast against the background behind them.
5. **Given** dark mode and a newsletter with divider lines or boxes drawn as borders, **When** it opens, **Then** the lines are still visible as dark grey on black, not bright white bars.
6. **Given** dark mode and a newsletter that sets no colors of its own, **When** it opens, **Then** it shows the app's dark paper (#000) and ink, as the app's own screens do.
7. **Given** dark mode, **When** a newsletter opens, **Then** our own date and subject at the top of the letter (spec 039) use the app's dark ink and meta colors on the same black.

---

### User Story 2 - Light and e-ink stay as they are (Priority: P1)

A reader in light mode or e-ink mode opens a newsletter and sees it exactly as before this feature: the newsletter's own colors in light mode, pure black on white in e-ink.

**Why this priority**: Dark mode must not change what works today in the other modes.

**Independent Test**: Render each test newsletter in light and e-ink before and after the change; the cleaned letter is identical.

**Acceptance Scenarios**:

1. **Given** light mode, **When** a newsletter opens, **Then** its colors are exactly as the sender sent them, as today.
2. **Given** e-ink mode, **When** a newsletter opens, **Then** it shows as today: black on white, pictures in greyscale.

---

### User Story 3 - Switching modes with a letter open (Priority: P2)

The reader has a newsletter open and switches the app's mode (in Settings, or because the device switches between light and dark). The open newsletter changes to the new mode without being closed and reopened, and keeps its image choice.

**Why this priority**: Expected behavior, but less common than opening a letter.

**Independent Test**: Open a newsletter in light mode, switch to dark (and back, and to e-ink); the letter re-renders in each mode, and loaded images stay loaded.

**Acceptance Scenarios**:

1. **Given** a newsletter open in light mode, **When** the reader switches the app to dark mode, **Then** the newsletter shows in its dark rendering.
2. **Given** a newsletter open in dark mode with images loaded, **When** the mode changes, **Then** images stay loaded in the new mode.
3. **Given** the app follows the device's setting, **When** the device switches between light and dark, **Then** the open newsletter follows.

---

### User Story 4 - Pictures in dark mode (Priority: P3)

The reader opens a newsletter with pictures in dark mode. The colors inside a picture cannot be rewritten, so pictures are shown slightly dimmed (about 90% brightness), which takes the glare off white charts and picture buttons without making photos look wrong.

**Why this priority**: The text and backgrounds are the main problem; pictures are a known limit that both approaches share.

**Independent Test**: Open a test newsletter with photos, a white chart and a dark logo on a see-through background in dark mode; pictures show as described in FR-010.

**Acceptance Scenarios**:

1. **Given** dark mode and a newsletter with loaded pictures, **When** it opens, **Then** pictures show at 90% brightness; in light and e-ink they show as today.
2. **Given** dark mode and hidden pictures, **When** it opens, **Then** the "Image hidden" boxes use the app's dark meta color and line, as today.

### Edge Cases

- A newsletter that ships its own dark-mode styles (styles meant for dark mode in email apps): our rewrite still applies to all of its styles, including those, so the result is our true black and contrast rules, not the sender's dark palette.
- Colors written in forms the rewrite does not understand (for example color functions newer than email clients support, or names it does not know): left as sent; the frame's dark paper and ink still apply where the newsletter sets nothing. The test fixtures list which forms are covered.
- Background pictures set in styles: these are already removed when the letter is cleaned (spec 025), so the color behind them is what shows, rewritten.
- Semi-transparent colors: the rewrite keeps their transparency.
- Text that sets only a color and sits on a background set by a parent: text is lightened and backgrounds are darkened independently, so the pair still contrasts (both rules aim for the same black ground).
- A very large newsletter (for example 300 KB of HTML): opening it in dark mode is still quick (SC-003).
- Our own "Image hidden" boxes and the letter head (spec 039) are drawn by the app, not rewritten: they use the app's dark colors directly.
- The newsletter's text that was white on a dark background but sits in a section whose background is set by a picture that is removed: the area falls back to black, so the white text stays readable.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: In dark mode, every newsletter MUST be shown in a dark rendering automatically, with no reader action, setting or toggle.
- **FR-002**: In dark mode, the frame's own paper behind the newsletter MUST be pure black (#000), matching the app's dark ground (today it is #121212); the app's dark ink MUST be the default text color.
- **FR-003**: In dark mode, every background color the newsletter sets MUST be rewritten: light backgrounds become very dark, with white and near-neutral light backgrounds becoming pure black; dark backgrounds stay dark; a pale colored background keeps a faint hint of its hue; a strongly colored background (a button or badge) keeps its color, darkened enough that light text on it meets 4.5:1.
- **FR-004**: In dark mode, every text color the newsletter sets MUST be rewritten: dark text becomes light, light text stays light, and the result MUST have a contrast of at least 4.5:1 against pure black. Text keeps its hue where it had one (links, colored headings).
- **FR-005**: In dark mode, every border and rule color the newsletter sets MUST be rewritten to a dark grey (keeping a dim hint of hue) that is visible on black and is never brighter than the text.
- **FR-006**: The rewrite MUST cover colors set in inline styles, in the newsletter's own style blocks (including rules inside media queries), and in legacy color attributes (background color, text color, link colors, border color, and font color).
- **FR-007**: The rewrite MUST understand the color forms newsletters use: hex (3, 4, 6 and 8 digits), rgb and rgba, hsl and hsla, and the named colors of the CSS standard; transparency MUST be kept. Colors it cannot read MUST be left as sent.
- **FR-008**: The rewrite MUST happen while the newsletter is cleaned, before it reaches the frame, so the frame never needs to run a script, and the result MUST be the same on the web, desktop and phone apps.
- **FR-009**: In light mode and e-ink mode, the cleaned newsletter MUST be identical to what is shown today.
- **FR-010**: In dark mode, pictures MUST be shown slightly dimmed, at 90% brightness (no other change), and the app's own "Image hidden" boxes MUST keep their dark colors.
- **FR-011**: When the app's mode changes while a newsletter is open, the newsletter MUST re-render in the new mode, keeping the reader's image choice.
- **FR-012**: The app's own additions inside the frame (the frame's color-scheme line from spec 034, the date and subject head from spec 039, the "Image hidden" boxes) MUST keep working and use the app's colors for the mode, not rewritten ones.
- **FR-013**: The rewrite MUST NOT use the app's accent color anywhere (spec 038); the app's own colors in the frame come from the design system's ink, meta and line values.
- **FR-014**: Cleaning a newsletter for dark mode MUST NOT add network access, scripts or anything else to what the frame allows today.
- **FR-015**: The color rules MUST be checked by automated tests, including fixture newsletters modeled on common newsletter builders (Substack, Mailchimp, beehiiv and table-based news layouts such as Axios). Fixtures MUST be written for the tests; real mail MUST NOT be committed.

### Key Entities

- **Newsletter rendering mode**: light, dark or e-ink, taken from the app's mode (chosen, or following the device). Already exists; dark now also rewrites the newsletter's colors.
- **Color role**: whether a color the newsletter sets is a background, text or line color; it decides how the color is rewritten.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: In dark mode, on every test fixture and on all approved dev newsletters, no text the newsletter sets has a contrast below 4.5:1 against the background it sits on.
- **SC-002**: In dark mode, on every test fixture whose original background is white or near white, at least 95% of the newsletter's area outside pictures is pure black or within a hair of it.
- **SC-003**: Opening a newsletter in dark mode takes no noticeably longer than in light mode: the extra cleaning time is under 100 ms for a 100 KB newsletter on a mid-range phone.
- **SC-004**: In light and e-ink modes, every test fixture cleans to exactly the same result as before this feature.
- **SC-005**: Snug reports no layout errors and axe reports no violations for the newsletter view in light, dark and e-ink, and the built screens match the approved mockups in the visual QA review.

## Assumptions

- Feature G of the Dec 11 plan, after feature F (spec 039, merged). It changes `apps/client/src/feed/newsletterHtml.ts` and, if needed, `apps/client/src/pages/Letter.tsx`; no change to the newsletter frame's toolbar or layout.
- No data or contract change: the rewrite happens on the reader's device each time a letter is shown; stored newsletters are not changed.
- No new library: the approach is our own rewrite (Chris, Dec 11). Dark Reader is not added.
- "Dark mode" is the mode the app already resolves for the frame today (the app's chosen mode, or the device's when the app follows it).
- Pictures cannot be recolored; they are only dimmed slightly. Making dark logos on see-through pictures readable is out of scope.
- Spec 038 (PR 73) removes the app's accent token; the frame's own link color in dark mode comes from ink or the newsletter's own (rewritten) link color.
