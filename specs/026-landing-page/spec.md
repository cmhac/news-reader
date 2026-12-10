# Feature Specification: Landing page and sign-in

**Feature Branch**: `026-landing-page`

**Created**: 2026-12-10

**Status**: Approved by the coordinator, Dec 10, 2026 (UI-phase mandate from Chris, Dec 9)

**UI impact**: significant

<!--
  UI impact: does this feature change what any screen shows?
  none: no. minor: yes, small (no new screen). significant: new screens or a visible redesign;
  mockups (Design artifacts) must be exported to specs/NNN-slug/design/ with a README.md and approved
  by Chris before any UI code is written. `pnpm gate spec-check` enforces this.
-->

**Input**: User description: "Landing page and properly designed sign-in in the Kinds design system. Today "/" is the unstyled static public Home page from spec 015 (it explains the app and links the privacy policy, which Google OAuth branding needs; it must stay public and keep the privacy link), and /sign-in is a minimal styled page. Chris wants a properly designed public landing page and sign-in page using our design system (packages/ui, spec 008 Kinds: Literata + Schibsted Grotesk, cobalt accent, never orange/coral/vermilion, dark mode true black, e-ink pure black and white). Signed-out visitors to "/" see a landing page that explains what the app does (official outlet Bluesky feeds and your own Gmail newsletters in one newest-first list, no ranking, articles open at the publisher) and leads to sign-in (Sign in with Google, or an emailed magic link, which now works via Resend). Signed-in readers who open "/" go straight to /feed. The sign-in page is redesigned to match (clear states for link sent, errors, unverified-Google note). The privacy policy page stays reachable from both pages and is restyled to match. Works at phone 390px and desktop 1280px in light, dark and e-ink."

## Background

Chris asked on Dec 10, 2026: "I think we need a properly designed sign in page ... please autonomously spec out and implement a landing page using our design system." The coordinator owns Spec Kit decisions for UI-phase specs (Chris, Dec 9, 2026, 10:03 PM ET) and approves this spec and answers clarify.

Today the app's front door is two pages that were built to prove sign-in works, not to be seen:

- `/` is the plain Home page from spec 015: two sentences, a "Sign in" link and a "Privacy policy" link, in system colors inside a generic toolbar. Google's OAuth branding settings name this page as the app's home page and require it to link the privacy policy, so it must stay public and keep that link.
- `/sign-in` (spec 023) uses the design system's tokens and buttons but is a narrow stack of a heading, a Google button, a note and an email field. It shows the "link sent" and error messages as plain lines.
- `/privacy` (spec 015) is plain text in system colors. Its "Disconnecting" section still points readers to the sign-in page, but since spec 023 Gmail is disconnected from Settings.

This feature gives all three public pages the Kinds look of spec 008 (`packages/ui`): Literata headlines, Schibsted Grotesk text, cobalt accent, true-black dark mode, pure black-and-white e-ink, flush-left content.

Facts the landing page states, all already true of the product:

1. News comes from outlets' official Bluesky accounts: the posts that link to their stories (spec 018).
2. Newsletters come from the reader's own Gmail with read-only access. Only senders the reader approves are stored, for that reader alone; other mail is never stored (constitution VIII, privacy page).
3. One list, newest first, with no ranking, scoring or personalization (constitution VIII).
4. Stories open at the publisher, where the reader's own subscriptions and sign-ins apply; the app never stores article text and never bypasses a paywall (constitution VIII).
5. Sign-in is with Google or with a one-time link sent by email (spec 015; email delivery through Resend since Dec 10).

## Clarifications

### Session 2026-12-10

Answered by the coordinator, who owns Spec Kit decisions for UI-phase specs (Chris, Dec 9, 2026, 10:03 PM ET).

- Q: How should the Google button look, given Google's Sign in with Google branding guidelines (checked Dec 10: the "G" must be the standard full-colour logo on a white background, never monochrome; text "Sign in with Google", "Sign up with Google" or "Continue with Google"; light, dark and neutral themes; Google Sans Medium 14/20)? → A: Follow Google's guidelines as the one exception to the design tokens: the light theme in light mode, the dark theme in dark mode, and the light theme with the colour "G" in e-ink. All other controls stay Kinds (FR-010).
- Q: Where do the sign-in actions live? → A: On the landing page itself (Google and the email form), as one sign-in block reused on `/sign-in`, which stays the target of reader-only redirects and of the Google and email-link returns (FR-003, FR-019).
- Q: What illustrates the landing page? → A: An example feed drawn with the real feed item shapes (a news card, a newsletter, a Bluesky post and one read item), with invented headlines from clearly fictional outlets that are not real brands, labelled as an example (FR-005).
- Q: Does this feature restyle `/privacy` and fix its stale disconnect instruction? → A: Yes: restyle it and change only the sentence that says to disconnect Gmail on the sign-in page, which now says Settings. No other policy change (FR-022, FR-023).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Understand the app and start signing in (Priority: P1)

Someone who has never used the app opens its address. They see the name, a one-line promise ("Your outlets and newsletters, newest first."), a short explanation, a picture of what the feed looks like, and the ways to sign in, without scrolling on a desktop screen and within the first screen on a phone. A few short points explain where the news and newsletters come from and what happens to their mail. The privacy policy is one tap away.

**Why this priority**: This is the page Google shows as the app's home, and the first thing anyone sees. Without it the app looks unfinished and its Gmail access is unexplained.

**Independent Test**: Open `/` signed out at 390px and 1280px in light, dark and e-ink; check the name, promise, explanation, example feed, sign-in actions and privacy link are present, readable and laid out as in the mockups, with no layout or accessibility errors.

**Acceptance Scenarios**:

1. **Given** a signed-out visitor, **When** they open `/`, **Then** they see the app name, the promise headline, a short explanation, the sign-in actions and a link to the privacy policy.
2. **Given** a desktop window 1280px wide and 800px tall, **When** the page loads, **Then** the headline, explanation, sign-in actions and the example feed are all visible without scrolling.
3. **Given** a phone 390px wide, **When** the page loads, **Then** the headline and the primary sign-in action are visible without scrolling, and the example feed and the points follow below.
4. **Given** the page, **When** the visitor reads the points, **Then** they learn that news comes from outlets' official Bluesky accounts, newsletters come from their own Gmail with read-only access and only approved senders are kept, the list is newest first with no ranking, and stories open at the publisher.
5. **Given** the example feed, **When** it is shown, **Then** it is drawn with the feed's own item shapes (a news card, a newsletter, a Bluesky post) with sample content that is clearly marked as an example and is not presented as real reporting.
6. **Given** the page, **When** the visitor chooses "Privacy policy", **Then** the privacy policy opens.

---

### User Story 2 - Sign in (Priority: P1)

The visitor signs in from the landing page or from the sign-in page, either with Google or by asking for a one-time link by email. Every step says what is happening: the Google button shows it is opening Google; the email form shows it is sending, then confirms the address it sent to, tells the reader to open the link on this device, and lets them change the address or send again. Problems are shown in one clear message near the action that caused them. A short note explains Google's "unverified app" warning before the reader meets it.

**Why this priority**: Nobody reaches the feed without signing in. A sign-in that looks broken, or leaves the reader unsure whether an email went out, stops everyone.

**Independent Test**: With a stubbed backend, go through Google sign-in start, email link request, link sent, send again, change address, invalid address, sending failure and expired-link return, at both widths and in all three modes; check each state matches the mockups and is announced to screen readers.

**Acceptance Scenarios**:

1. **Given** the sign-in actions, **When** the reader chooses "Continue with Google", **Then** the button shows a busy state ("Opening Google…") and cannot be pressed twice, and the reader is sent to Google.
2. **Given** the email form, **When** the reader enters an address and asks for a link, **Then** the button shows "Sending…" and cannot be pressed twice; on success the form is replaced by a confirmation that names the address, tells them to open the link on this device, and offers "Use a different email" and "Send again".
3. **Given** the confirmation, **When** the reader chooses "Send again", **Then** a new link is requested for the same address and the confirmation says a new link was sent; **When** they choose "Use a different email", **Then** the empty form returns with focus in the address field.
4. **Given** an address that is not a valid email, **When** the reader asks for a link, **Then** no request is sent and the field shows what is wrong.
5. **Given** the request fails (for example the sending limit is reached or there is no connection), **When** the reader asks for a link, **Then** a message near the form says it was not sent and why in plain words, and the form keeps the address so they can try again.
6. **Given** the reader returns from an expired or already-used email link, or cancels at Google, **When** the sign-in page opens, **Then** it explains what happened in one message and the sign-in actions are ready to use.
7. **Given** the sign-in actions, **When** they are shown, **Then** a short note near the Google button explains that Google may warn the app is unverified and how to continue.
8. **Given** the reader completes sign-in, **When** they arrive back, **Then** they go to where they were headed, or to the feed.

---

### User Story 3 - Signed-in readers skip the front door (Priority: P1)

A reader who is already signed in and opens `/` (for example from a bookmark or the home screen) goes straight to their feed, without seeing the landing page flash first. The same holds for `/sign-in`.

**Why this priority**: The landing page is for newcomers. A signed-in reader should land in the product in one step.

**Independent Test**: With a signed-in session, open `/` and `/sign-in` and check the reader ends on `/feed` and the landing content never appears.

**Acceptance Scenarios**:

1. **Given** a signed-in reader, **When** they open `/`, **Then** they arrive at `/feed` and the landing content is not shown on the way.
2. **Given** the session check is still running, **When** `/` is opened, **Then** the page shows only the plain background until the check finishes (it never shows a half-built landing page and then jumps).
3. **Given** a signed-out visitor, **When** the session check finishes, **Then** the landing page appears.

---

### User Story 4 - Read the privacy policy (Priority: P2)

Anyone can open the privacy policy from the landing page and the sign-in page. It reads like the rest of the app: the same type, colors and modes, a clear heading per topic, and a way back to the front page. Its advice about disconnecting Gmail points to the right place.

**Why this priority**: The policy is required for Google sign-in and must be public, but its content already exists; this story restyles it and fixes one stale instruction.

**Independent Test**: Open `/privacy` signed out at both widths in all three modes; check the headings, body text, link back to `/`, and that the disconnect advice names Settings.

**Acceptance Scenarios**:

1. **Given** anyone, **When** they open `/privacy`, **Then** the policy is shown in the design system's type and colors, readable at 390px and 1280px, with a link back to the front page.
2. **Given** the "Disconnecting and deleting your data" section, **When** it is read, **Then** it tells readers to choose Disconnect Gmail in Settings (not on the sign-in page) and still explains that Google account settings can remove access.
3. **Given** a signed-in reader, **When** they open `/privacy`, **Then** they can read it (it never redirects).

---

### Edge Cases

- The app's backend configuration is missing (a broken build): the landing page and privacy policy still show; the sign-in actions are replaced by the existing configuration error message, so the public pages never go blank.
- The visitor has JavaScript-heavy content blocked or a very slow connection: the landing content is text and design-system components; the example feed uses no remote images, so nothing waits on a network image.
- The reader opens the emailed link on a different device or browser: the confirmation already told them to open it on this device; if they do not, they are simply signed in on the other device.
- The reader asks for many links in a row: each "Send again" shows its result; a refusal from the sending limit is shown as a message with the address kept.
- A very long email address: it wraps inside the confirmation without overflowing at 390px.
- A reader with the e-ink mode: no grey, no colour meaning; busy, error and confirmation states are told apart by text and borders, not colour. The Google button is the one exception: Google's light theme with its colour logo (FR-010).
- A reader with reduced motion: no animation is needed to understand any state.
- Large text (browser zoom 200%): the pages reflow to one column without clipping or horizontal scrolling.
- Search engines and Google's branding check fetch `/`: the page title and description name the app, and the privacy link is a plain link to `/privacy`.

## Requirements *(mandatory)*

### Functional Requirements

**Landing page (`/`)**

- **FR-001**: `/` MUST stay public and show the landing page to signed-out visitors, with a visible link to `/privacy` (required by Google's OAuth branding).
- **FR-002**: The landing page MUST show the app name, the headline "Your outlets and newsletters, newest first." and a short explanation of what the app does.
- **FR-003**: The landing page MUST offer both ways to sign in (Google, and a one-time link by email) on the page itself, using the same sign-in block as `/sign-in` (FR-010 to FR-018).
- **FR-004**: The landing page MUST explain, in a few short points, the facts listed under Background 1 to 4: news from outlets' official Bluesky accounts; newsletters from the reader's own Gmail, read-only, only approved senders stored; one newest-first list with no ranking; stories open at the publisher with the reader's own subscriptions.
- **FR-005**: The landing page MUST show an example of the feed drawn with the design system's real feed item shapes (one news card, one newsletter, one Bluesky post, at least one unread and one read), using sample content that is labelled as an example, comes from clearly fictional outlets that are not real brands, and loads no remote images.
- **FR-006**: At 1280×800 the headline, explanation, sign-in block and example feed MUST be visible without scrolling. At 390×844 the headline and the Google sign-in button MUST be visible without scrolling.
- **FR-007**: A signed-in reader who opens `/` MUST be sent to `/feed` (replacing `/` in history). While the session is being checked, `/` MUST show only the plain background (no landing content).
- **FR-008**: The page MUST have a document title and description naming the app, one level-one heading, and landmark regions (header, main, footer).
- **FR-009**: The landing page MUST have a footer with the privacy policy link and nothing that implies a company, pricing or app-store presence that does not exist.

**Sign-in block (on `/` and `/sign-in`)**

- **FR-010**: The primary action MUST be "Continue with Google", drawn as Google's branding guidelines require: the standard full-colour "G" on white, Google's light theme in light mode and in e-ink and its dark theme in dark mode, Google Sans text, kept at its proportions. It is the only control that does not use the design tokens. Pressing it MUST show a busy state ("Opening Google…"), ignore further presses while busy, and start Google sign-in.
- **FR-011**: Next to the Google action there MUST be a short note explaining that Google may say the app is unverified, that this is because Google has not reviewed it yet, and how to continue.
- **FR-012**: The secondary way MUST be an email field with the action "Email me a sign-in link". The field MUST be labelled, use the email keyboard and autofill, and check the address format before sending.
- **FR-013**: While a link is being requested, the action MUST show "Sending…" and ignore further presses.
- **FR-014**: After a link is sent, the form MUST be replaced by a confirmation that names the address, says to open the link on this device, and offers "Send again" and "Use a different email". "Send again" requests a new link for the same address and confirms it; "Use a different email" restores the empty form and focuses the field.
- **FR-015**: When a request fails, a message next to the form MUST say the link was not sent and why in plain words; the address MUST be kept.
- **FR-016**: When the reader returns from Google or from an email link with an error (expired or used link, cancelled at Google), the sign-in block MUST show one message explaining it, above the actions.
- **FR-017**: All status changes (busy, sent, error) MUST be announced to assistive technology, and errors MUST be tied to the field or action they concern.
- **FR-018**: When the app's backend configuration is missing, the sign-in block MUST be replaced by the existing configuration error message; the rest of the page still shows.

**Sign-in page (`/sign-in`)**

- **FR-019**: `/sign-in` MUST be a focused page in the same style: the app name linking to `/`, a short heading, the sign-in block, and links to the privacy policy and back to the front page.
- **FR-020**: A signed-in reader on `/sign-in` MUST go on to where they were headed, or to `/feed`, as today.
- **FR-021**: Signed-out readers sent from a reader-only page MUST still arrive at `/sign-in` and come back to that page after signing in, as today.

**Privacy policy (`/privacy`)**

- **FR-022**: `/privacy` MUST be restyled with the design system (serif headings, sans body, readable line length, all three modes) and keep all of its current sections and meaning.
- **FR-023**: The disconnect section MUST name Settings as the place to disconnect Gmail, instead of the sign-in page.
- **FR-024**: `/privacy` MUST stay public for everyone, signed in or not, and link back to `/`.

**All three pages**

- **FR-025**: Apart from the Google button (FR-010), the pages MUST use only design-system tokens and components (spec 008): Literata headlines, Schibsted Grotesk text, the cobalt accent (never orange, coral or vermilion), true-black dark mode and pure black-and-white e-ink, following the device's light or dark setting unless a mode is chosen.
- **FR-026**: The pages MUST lay out without overflow, overlap or clipping at 390px and 1280px in all three modes, pass the accessibility checks with no violations, meet WCAG AA contrast, and keep all touch targets at least 44px.
- **FR-027**: The pages MUST NOT use the generic toolbar or system-colour styles of the old bare pages; the bare styles are removed once no page uses them.
- **FR-028**: The landing page, sign-in page and privacy policy MUST be in the layout, accessibility and recording checks, in all three modes at both widths.

### Key Entities

No new data. The pages use the existing reader session (signed in or not, and where the reader was headed) and the existing sign-in actions.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A first-time visitor can start signing in within 5 seconds of the page loading, without scrolling, at both 390px and 1280px.
- **SC-002**: A visitor can answer "where does the news come from, what happens to my email, and how is the list ordered?" from the landing page alone, without opening another page.
- **SC-003**: Every sign-in state (idle, opening Google, sending, sent, sent again, invalid address, failed, returned with error, configuration error) is shown and announced, and each is covered by an automated check.
- **SC-004**: A signed-in reader opening `/` reaches the feed without ever seeing landing content.
- **SC-005**: The three pages show zero layout errors and zero accessibility violations in light, dark and e-ink at 390px and 1280px.
- **SC-006**: The coordinator's visual review of the recordings finds the pages consistent with the Kinds mockups and the client feed.

## Assumptions

- The reader session, Google sign-in, email link sending and return-error handling built in specs 015 and 023 are reused; this feature changes how they look and how their states are shown, not how sign-in works.
- The email link opens `/sign-in` on return, as today; Supabase sends the email through Resend (dev, Dec 10). The app does not state how long a link lasts, because that is a backend setting that can change.
- The app is still in Google's "In production, unverified" state, so the unverified-app note stays.
- No marketing analytics, cookies banner, pricing or waitlist: the app is for a small number of invited readers.
- The example feed uses fixed sample content shipped with the app; it does not read the live catalogue, so the landing page needs no sign-in or network data.
- The native shells (later UI steps) show the sign-in page, not the landing page; the landing page is for the web.
- Out of scope: sign-up flows, account deletion, password sign-in, other providers, changing the email template, the Settings and Sources screens (other UI threads), and the newsletter screens.
