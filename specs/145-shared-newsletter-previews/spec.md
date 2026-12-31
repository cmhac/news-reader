# Feature Specification: Link previews for shared newsletter links

**Feature Branch**: `145-shared-newsletter-previews`

**Created**: 2026-12-31

**Status**: Approved (Chris, Dec 31, 2026: build now)

**UI impact**: none

<!--
  UI impact: none. The visible page is unchanged; only what the page tells messaging apps changes.
-->

**Input**: User description: "When I text links from this app, messaging apps don't show a preview. Shared newsletter links should show one (the newsletter's name, subject and main picture). Newsletter links only, not news articles." (Chris, Dec 31, 2026; issue 267)

## Background

Facts checked in the repository on Dec 31, 2026:

1. A reader's public newsletter link (spec 057) opens `/shared/<token>`. The web app serves the same empty page for every address, and the newsletter appears only after the page's code runs and asks the database for it.
2. Messaging apps and link-preview tools read the page the way it is first sent and do not run its code (Apple documents this for Messages). They find no title, description or picture, so they show a bare link.
3. The public page already shows a visitor the sender's name, the subject and the cleaned newsletter. The cleaning removes the reader's email addresses, personal links, tracking pixels and the footer, and a link that is turned off, unknown or malformed shows "This newsletter is no longer shared".
4. A newsletter's featured picture (specs 044 and 111) is recorded once per letter. It is either a picture at the sender's own public address or a copy stored privately for the reader.
5. News article links open at the outlet's own site, so their previews are the outlet's to give. Routing them through this app is out of scope (Chris, Dec 31).

## Clarifications

### Session 2026-12-31

- Q: Should a newsletter whose main picture is only a private stored copy get a public copy for its card? → A: No. It gets a text-only card (the recommended option; a public copy would widen what is stored and shared). Chosen by the thread under Chris's "implement now"; Chris can ask for a later spec.
- Q: Which picture does the card use when a letter has several featured pictures? → A: The first one recorded for the letter, the same as the feed's lead picture.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - A texted newsletter link shows a preview (Priority: P1)

A reader shares a newsletter link in a message. The people who receive it see a card with the newsletter's name, its subject and its main picture, the way a link to a news site looks, so they know what they are about to open.

**Why this priority**: This is the whole request.

**Independent Test**: Ask for a live shared link's address the way a preview tool does (no code run) and read the page's head: it names the newsletter, the subject and a picture.

**Acceptance Scenarios**:

1. **Given** a live shared newsletter with a main picture, **When** a preview tool fetches its link, **Then** the page it receives carries the newsletter's name, subject and picture for the card.
2. **Given** the same link, **When** a person opens it in a browser, **Then** they see the same newsletter page as today.
3. **Given** a live shared newsletter with no usable main picture, **When** a preview tool fetches the link, **Then** the card shows the name and subject without a picture.

---

### User Story 2 - A turned-off link gives away nothing (Priority: P1)

A reader turns a link off, or someone guesses or edits an address. The preview carries nothing about any newsletter, only the app's own generic wording.

**Why this priority**: The link is the only protection a shared newsletter has, so a preview must never reveal more than the page would.

**Independent Test**: Fetch a link that was turned off, an address that never existed and a malformed address as a preview tool would. None of the pages contains any newsletter's name, subject or picture.

**Acceptance Scenarios**:

1. **Given** a link that was turned off, **When** a preview tool fetches it, **Then** the page carries no newsletter details.
2. **Given** an address that does not match any link, **When** it is fetched, **Then** the page carries no newsletter details.
3. **Given** a link is turned off after a preview was made, **When** a tool fetches it again, **Then** it gets no details (apps may keep the preview they already loaded).

---

### User Story 3 - Only what a visitor can already see (Priority: P1)

The preview shows the sender's name, the subject and a picture the public page can already show, cleaned the same way. It never contains the reader's email addresses, personal links, or anything else the public page removes.

**Why this priority**: Privacy rule for public links (constitution VIII).

**Independent Test**: Share a letter whose subject contains the reader's email address and whose picture address contains it too. The preview text shows "a reader" in place of the address and does not offer that picture.

**Acceptance Scenarios**:

1. **Given** a subject containing the reader's address, **When** the preview is made, **Then** the address is replaced as on the page.
2. **Given** a main picture whose address would be changed by that cleaning, **When** the preview is made, **Then** no picture is offered.
3. **Given** a main picture that exists only as a private copy, **When** the preview is made, **Then** no picture is offered and the private copy is never made public.

---

### Edge Cases

- Subjects or names with quotes, angle brackets, ampersands or very long text must not break or inject into the page; long text is shortened for the card.
- A newsletter with an empty subject uses the sender's name alone.
- The preview must never change what the page tells search engines: shared pages still ask not to be indexed or archived.
- If the preview's source cannot be reached, the page still opens normally with generic wording.
- A preview tool and a person fetching the same address get the same page; the app does not decide by who is asking.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The page sent for a live shared newsletter's link MUST already carry the newsletter's sender name, subject and, when one is allowed, a main picture, in the form messaging apps read for link cards, without running any of the page's code.
- **FR-002**: The card MUST have a title made from the subject, a description naming the sender, and a large picture card when a picture exists.
- **FR-003**: For a link that is turned off, unknown or malformed, the page MUST carry the app's generic title and no newsletter name, subject, picture or text.
- **FR-004**: The preview MUST use the same cleaned name and subject the public page shows, so the reader's email addresses never appear in it.
- **FR-005**: A main picture MUST be offered only when it is a picture at the sender's own public address that the cleaning leaves unchanged. A privately stored copy MUST never be made public for a preview.
- **FR-006**: Text put in the page MUST be safely escaped, and the card text MUST be shortened to fit common card limits.
- **FR-007**: The visible page, its behaviour for visitors, its "no longer shared" state and its no-index and no-referrer settings MUST be unchanged.
- **FR-008**: The change MUST cover newsletter links only. News article links and every other address in the app are unchanged.
- **FR-009**: Nothing about who asks (reader, visitor, tool) is stored; a preview request is an ordinary page request.

### Key Entities

- **Shared newsletter link**: the long random address of one newsletter a reader chose to share (spec 057).
- **Link card**: the name, subject and picture a messaging app shows for that address.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: For 100% of live shared newsletters, a preview tool that does not run code receives the newsletter's name and subject.
- **SC-002**: For turned-off, unknown and malformed addresses, 0 pages contain any newsletter name, subject or picture.
- **SC-003**: For test letters containing the reader's address in the subject or the picture address, 0 previews contain the address.
- **SC-004**: A person opening a shared link sees the same page, in the same time, as before the change (no visible difference).
- **SC-005**: A texted live link shows a card with title, sender and (when allowed) picture in iMessage on a phone, checked by hand once.

## Assumptions

- Messaging apps read the page head the way their documentation says (Open Graph and Twitter card tags); the hand check in SC-005 confirms it on one device.
- Newsletters whose main picture exists only as a private copy show a text card. Making a public copy would widen what is stored and shared, so it is left for a later spec if Chris wants it.
- The card's picture is the first recorded featured picture of the letter, as in the feed.
- Messaging apps may keep a preview already loaded after a link is turned off; this cannot be undone from here, and the coordinator's explanation to Chris already says so.
- Apps in the phone and desktop shells make links to the web app's address, so they get previews with no app change.
- The generic wording for non-newsletter addresses is the app's existing title and description; nothing is added for them.
