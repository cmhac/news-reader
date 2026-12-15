# Feature Specification: Sources shows followed outlets, with an Add new sources flow

**Feature Branch**: `084-sources-add-flow`

**Created**: 2026-12-15

**Status**: Approved

**UI impact**: significant

**Input**: User description: "I'm thinking we probably need a better flow for users to manage their own subscribed news outlets vs discovering new ones. Currently we just show a big list of all of them, but we need a better way to manage it. In sources table we should just show the ones the user subscribed to and then below that a button that's saying add new sources and then a flow for adding them. Please add this to this wave, propose a spec and show me some mockups of options" (Chris, Dec 14 2026; GitHub issue 156). Notion card: https://app.notion.com/p/4374e2bd7cb38163ab6bca63ef81631f

## Context

Today the Sources page lists newsletters at the top, then every outlet in the catalogue, each with a tick that puts it in the reader's feed or takes it out ("3 of 12 in your feed"). A reader who follows a few outlets has to scan past every outlet they do not follow to find the ones they do. Spec 079 (pull request 152, merged Dec 14) moved followed outlets above the others; this feature goes further and replaces that ordering, because outlets the reader does not follow are no longer on the Sources page at all.

"Follow" in this spec means the same thing the app already stores as an outlet the reader chose for their feed (spec 062). No new kind of subscription is introduced.

## Design choice

### Session 2026-12-15

- Q: Which mockup option (A full add page, B sheet with checkboxes, C discover with recent stories)? → A: **C, Discover with recent stories** (Chris, decision card). "Add new sources" opens a Discover page: one card per outlet the reader does not follow, with its two newest headlines and a Follow button; "See recent stories" opens a preview of that outlet's recent stories with a Follow button. On Sources, a phone reader swipes a followed outlet left to reveal "Stop following"; on a computer each row has a ⋯ button with "Stop following". Desktop Discover is a two-column grid of cards.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Sources lists only the outlets I follow (Priority: P1)

A reader opens Sources. Under Newsletters, the Outlets section lists only the outlets they follow, each with its logo and name. Tapping one opens the feed for that outlet, as today. Directly below the list is an "Add new sources" button. Outlets they do not follow are not listed here.

**Why this priority**: It is the core of the request and fixes the "big list" problem on its own.

**Independent Test**: Follow 3 of 12 outlets, open Sources, and check that exactly those 3 outlets are listed, followed by the "Add new sources" button.

**Acceptance Scenarios**:

1. **Given** a reader follows 3 of 12 outlets, **When** they open Sources, **Then** the Outlets section lists those 3 outlets and no others.
2. **Given** the list of followed outlets, **When** the reader taps an outlet, **Then** the feed opens filtered to that outlet, as today.
3. **Given** the list, **When** the reader looks below it, **Then** they see an "Add new sources" button.
4. **Given** a reader follows no outlets, **When** they open Sources, **Then** the Outlets section shows a short empty message that explains they follow no outlets yet, with the "Add new sources" button as its main action.
5. **Given** the reader has newsletters, **When** they open Sources, **Then** Newsletters still sit above Outlets, unchanged.

---

### User Story 2 - Add outlets through the Add new sources flow (Priority: P1)

The reader taps "Add new sources". A Discover page opens with a card for each catalogue outlet they do not follow yet: logo, name, website, its two newest headlines and a Follow button, with a search box above. "See recent stories" on a card opens a preview of that outlet's recent stories with a Follow button at the bottom, so the reader can judge an outlet before following it. When they follow one, it is saved right away, and when they leave the flow, the outlet appears in their list on Sources and its stories appear in their feed.

**Why this priority**: Without it, a reader could never add an outlet once unfollowed ones leave the Sources page.

**Independent Test**: From Sources, open Add new sources, search for an outlet by part of its name, follow it, return to Sources, and see it in the list; open the feed and see its stories.

**Acceptance Scenarios**:

1. **Given** the reader opens the flow, **When** it loads, **Then** it shows a card for every active catalogue outlet the reader does not follow, in alphabetical order, each with logo, name, website and its two newest headlines.
7. **Given** a card, **When** the reader taps "See recent stories", **Then** a preview opens with that outlet's recent stories, newest first, and a Follow button; following there works like following from the card, and Back returns to Discover.
8. **Given** an outlet has no stories in the app yet, **When** its card shows, **Then** it says "No recent stories yet" in place of headlines and can still be followed.
2. **Given** the flow, **When** the reader types in the search box, **Then** only outlets whose name or website contains the typed text stay listed, ignoring case and accents.
3. **Given** an outlet in the flow, **When** the reader follows it, **Then** the choice is saved at once, the control shows it is followed, and the reader can undo it (unfollow) in the same place before leaving.
4. **Given** the reader followed one or more outlets in the flow, **When** they go back to Sources, **Then** those outlets are in the followed list without a reload.
5. **Given** the reader follows every outlet in the catalogue, **When** they open the flow, **Then** it says they already follow every outlet and still offers "Request an outlet".
6. **Given** the search finds nothing, **When** the reader looks at the result, **Then** it says no outlet matches and offers "Request an outlet", carrying the typed text into the request form's name field.

---

### User Story 3 - Stop following an outlet from Sources (Priority: P2)

A reader wants an outlet out of their feed. From the followed list on Sources they can stop following it. After that it leaves the list and its stories leave the feed; it can be added again through Add new sources.

**Why this priority**: Managing (removing) is the other half of the request; the tick that does this today goes away with the long list.

**Independent Test**: On Sources, stop following an outlet, see it leave the list, open Add new sources and find it there again.

**Acceptance Scenarios**:

1. **Given** a followed outlet on a phone, **When** the reader swipes its row left and taps "Stop following" (on a computer: the row's ⋯ button, then "Stop following"), **Then** it leaves the list and the page confirms the change with a way to undo it for a few seconds.
2. **Given** the reader undoes it, **When** the undo is saved, **Then** the outlet is back in the list in its place.
3. **Given** the reader stopped following an outlet, **When** they open Add new sources, **Then** the outlet is listed there again.
4. **Given** the save fails, **When** the reader stops following an outlet, **Then** the outlet stays in the list and the page says the change was not saved.

---

### User Story 4 - Request a missing outlet from the add flow (Priority: P3)

"Request an outlet" moves from the bottom of the Outlets list into the Add new sources flow, since that is where a reader looks for an outlet that is not there. The request form and "Your requests" work as today (spec 024).

**Why this priority**: The request feature already exists; this only moves its entry point.

**Independent Test**: Open Add new sources, follow the "Request an outlet" link, send a request, and see it under Your requests.

**Acceptance Scenarios**:

1. **Given** the flow, **When** the reader scrolls to its end, **Then** they find "Request an outlet" with its short hint.
2. **Given** the Sources page, **When** the reader looks under the followed list, **Then** "Request an outlet" is no longer there (only "Add new sources").

---

### Edge Cases

- The catalogue fails to load in the add flow: the flow shows the same error state Sources uses today, with Sources itself still usable.
- A save fails while following an outlet in the flow: the control returns to its previous state and the flow says the change was not saved.
- A tap while a save is in progress for the same outlet does nothing (no double saves).
- An outlet the reader follows becomes inactive in the catalogue (an administrator turned it off): it stays in the reader's list with a short "No new stories" note, so the reader can still stop following it; it is not offered in the add flow.
- An outlet the administrator adds to the catalogue appears in the add flow the next time it opens; it is never followed for the reader automatically.
- A long list of followed outlets (50 or more) still loads and scrolls without layout problems on a 320 px wide phone.
- Administrators still see the waiting outlet requests section on Sources (or in the admin section once spec 078 lands), unchanged.
- Onboarding (spec 062) keeps its own step for choosing outlets; it is not replaced by this flow.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The Outlets section of Sources MUST list only the outlets the reader follows, each with logo and name, ordered alphabetically by name.
- **FR-002**: Tapping a followed outlet MUST open the feed filtered to that outlet, as today.
- **FR-003**: An "Add new sources" button MUST sit directly below the followed list (or inside the empty state when the reader follows none) and open the add flow.
- **FR-004**: The add flow MUST list every active catalogue outlet the reader does not follow, alphabetically, with logo and name, and a search that narrows the list by name or website, ignoring case and accents.
- **FR-005**: Following an outlet in the add flow MUST be saved immediately and be undoable in place before the reader leaves the flow.
- **FR-006**: Outlets followed in the add flow MUST appear in the Sources list, and their stories in the feed, without a page reload.
- **FR-007**: The reader MUST be able to stop following an outlet from Sources; it then leaves the list, with an undo offered for at least 5 seconds.
- **FR-008**: "Request an outlet" MUST move from the Sources page into the add flow (at the end of the list and in the no-match result); the request form and Your requests stay as they are.
- **FR-009**: The Newsletters section, its senders row and its order above Outlets MUST stay as they are.
- **FR-010**: The "N of M in your feed" line MUST be replaced: Sources shows how many outlets the reader follows (for example "4 outlets", "1 outlet"), and the total catalogue size appears only in the add flow.
- **FR-011**: The add flow MUST work on phone and computer layouts and in light, dark and e-ink modes, and be fully usable by keyboard and screen reader (each follow control announces the outlet name and its state).
- **FR-012**: The add flow and the way to stop following MUST follow mockup option C in `design/`: a Discover page of outlet cards (two newest headlines each, Follow button, "See recent stories" preview with a Follow button; two columns on a computer), and on Sources swipe-left "Stop following" on phones and a ⋯ button with "Stop following" on computers.
- **FR-014**: Headlines on Discover cards and in the preview MUST come from stories the app already holds for that outlet; tapping a headline in the preview opens the story at the publisher as the feed does. Nothing new is fetched or stored for previews.
- **FR-013**: No change to what is stored: following and stopping use the reader's existing outlet choices (spec 062); no new data is kept about the reader.

### Key Entities

- **Outlet**: a news outlet in the shared catalogue (name, website, logo, active or not). Managed by administrators only.
- **Followed outlet**: an outlet the reader chose for their feed. This already exists (spec 062); this feature only changes how it is shown and changed.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: On Sources, 100% of listed outlets are ones the reader follows, and every followed outlet is listed.
- **SC-002**: A reader can find and follow a named outlet from Sources in under 20 seconds and in at most 4 taps plus typing.
- **SC-003**: A reader can stop following an outlet from Sources in at most 2 taps and undo it with 1 tap.
- **SC-004**: An outlet followed or unfollowed shows up correctly in Sources and the feed within 1 second of the save, with no reload.
- **SC-005**: No layout, overflow or accessibility errors on the changed screens at 320 px, 390 px and 1280 px wide in light, dark and e-ink modes.

## Assumptions

- "Subscribed" in Chris's request means the outlets the reader chose for their feed (spec 062); there is no separate subscription.
- The catalogue stays small for now (5 outlets on dev, perhaps up to about 50 later), so the add flow needs search but no categories, regions or paging in this feature. Categories can come later if the catalogue grows.
- Story previews on Discover use stories already in the app for every catalogue outlet (the app collects every catalogue outlet's stories whether or not anyone follows it).
- Spec 079 (PR 152, "followed outlets first", merged) is superseded: with only followed outlets listed, its ordering no longer applies, and its code is replaced.
- The feed's own Sources panel (filter) is unchanged; it already lists only sources in the reader's feed.
- The admin section (spec 078) owns adding outlets to the catalogue; this feature only lets readers follow outlets that are already in it.
