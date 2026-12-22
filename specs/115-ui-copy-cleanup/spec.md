# Feature Specification: Clean up the app's small text

**Feature Branch**: `115-ui-copy-cleanup`

**Created**: 2026-12-22

**Status**: Draft, waiting for Chris's review

**UI impact**: minor

**Input**: User description: "Find the notion item for cleanup of the apps UI copy. There is a lot of small descriptive UI text in this app and a lot of it feels very ai generated. Long text, overly descriptive, noticeably 'AI voice.' [...] write a spec for cleaning up the text based on the report and I will review the spec" (Chris, Dec 22 2026; Notion card https://app.notion.com/p/43a4e2bd7cb381f9abb9e7ae5d95c766).

## Context

The app has 435 pieces of interface text of four words or more ([list](https://claude.ai/artifact/AHDXZgH76Gt6mUJsVkGfqe)). The [research report](https://claude.ai/artifact/EJKgaR1EyD12AggWZ6xBtc) found few of the usual AI words in them. The problem is over-explaining: text that repeats the title above it or the button below it, reassures readers about something they didn't ask, or describes how the system works. The same failure is also worded several ways.

This feature deletes what isn't needed, shortens what is, and gives repeated messages one wording. Chris reviews the actual wording, line by line: [copy-decisions.md](copy-decisions.md) has the current text, the proposed text and the decision for every entry, and [the same list](https://claude.ai/artifact/ECEGVm2ET7hqQrfwSMk8WK) can be searched and filtered. The proposal takes the text from 4,654 words to 3,575.

Checking the text against the app also turned up lines that are wrong or leave out something important. They are kept apart from the style edits (User Story 1).

## Decisions for Chris

The spec is written with the recommended answer to each. The first two are also asked on cards in the thread.

1. **What the Privacy page says about Gmail access.** Recommended: say plainly that Google's permission also covers changing and sending mail, and that News reader only adds a label and updates read marks. Proposed text is entry 297.
2. **How to describe the feed's order.** Recommended: stop describing it. The alternative is to keep "newest first" and add that sources that post rarely get a boost.
3. **House style and length limits** (FR-007 to FR-010), including no final period on single-sentence text. These are recommendations from the report.
4. **The wording itself.** Any line in copy-decisions.md can be changed by its number.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - What the app says is true (Priority: P1)

A reader decides whether to connect Gmail, or whether to disconnect it, based on what the app tells them. Every statement about Gmail access, deletion and the feed's order matches what the app does.

**Why this priority**: A wrong promise about someone's email is worse than clumsy wording. It can ship without the rest.

**What is wrong now**:

| Now | What the app does | Entries |
| --- | --- | --- |
| "Read-only access"; "It can never send, change or delete your email"; "It only reads" | New connections ask for Google's broader permission, which [covers reading, composing and sending](https://developers.google.com/workspace/gmail/api/auth/scopes). The app adds its label and changes read marks. It has no code that sends, archives or deletes mail | 5, 218, 297 |
| "Newest first"; "No ranking and no algorithm"; "Nothing is ranked or hidden from you" | Sources that post rarely are moved up by as much as 12 hours (spec 093) | 9, 10, 11, 27, 74, 75, 313 |
| Disconnecting Gmail deletes "your stored newsletters" | It also deletes the ones the reader saved, which the dialog and the Privacy page don't say (spec 100) | 259, 307 |
| Rejecting a sender deletes its stored newsletters, with a count | Saved ones stay, and the count includes them (spec 100) | 229, 254, 255, 304 |
| Newsletters are stored "for you alone" | A newsletter shared by public link can be read by anyone with the link | 304 |

**Independent Test**: Read each entry marked "accuracy" on its screen and compare it with what the app does in that situation.

**Acceptance Scenarios**:

1. **Given** a visitor on the landing page or the Privacy page, **When** they read about Gmail, **Then** nothing says the access is read-only or that the app can't change mail, and the Privacy page says what the permission covers and what the app does with it.
2. **Given** a reader with saved newsletters, **When** they choose Disconnect Gmail, **Then** the dialog says saved newsletters are deleted too.
3. **Given** an approved sender with 5 newsletters, 2 of them saved, **When** the reader rejects it, **Then** the dialog, its button and the notice afterward say 3 are deleted, and the dialog says saved ones stay.
4. **Given** any screen, email or search preview, **When** it describes the feed, **Then** it doesn't claim the feed is unranked or strictly newest first.

---

### User Story 2 - Readers' screens say less (Priority: P1)

A reader moves through sign-in, Setup, the feed, newsletters, Saved, Sources and Settings and sees only text that helps with the next step.

**Why this priority**: This is Chris's complaint.

**Independent Test**: Open each reader screen in each state listed in copy-decisions.md and compare its text with the approved wording.

**Acceptance Scenarios**:

1. **Given** an entry marked Delete, **When** its screen opens, **Then** the line is gone and no empty gap is left where it was.
2. **Given** an empty screen such as Rejected senders, **When** the reader opens it, **Then** it shows one short line, with a button only where one exists today.
3. **Given** a dialog that deletes something, **When** it opens, **Then** it still states what is deleted, what stays and whether it can be undone.
4. **Given** a reader who uses a screen reader, **When** they reach a control whose visible description was removed, **Then** the control still has a clear spoken name.

---

### User Story 3 - The same problem always reads the same way (Priority: P2)

When something fails, the reader sees a short message in a familiar form that says what happened and what to do.

**Why this priority**: Errors are the largest group (128 entries) and the least consistent.

**Independent Test**: Trigger a failed save, a failed load and being offline on several screens and compare the messages.

**Acceptance Scenarios**:

1. **Given** a change that can't be saved on any reader screen, **When** it fails, **Then** the message is "Couldn't save. Try again."
2. **Given** a list that can't load, **When** it fails, **Then** the message is "Couldn't load" and the name of the thing, with the existing Try again button or a short instruction where there is no button.
3. **Given** a failure whose cause the app doesn't know, **When** the message shows, **Then** it doesn't guess at a cause.

---

### User Story 4 - Admin, emails and alerts match (Priority: P3)

Admin screens, the sign-in and invitation emails and the alerts follow the same rules.

**Why this priority**: Fewer people see Admin, and the emails are already short.

**Independent Test**: Open each Admin tab and dialog, and send each email to a test address, and compare with copy-decisions.md.

**Acceptance Scenarios**:

1. **Given** an administrator deleting an outlet or a user, **When** the dialog opens, **Then** every consequence it lists today is still there.
2. **Given** a sign-in or invitation email, **When** it arrives, **Then** it has the approved wording and its link and code still work.

---

### User Story 5 - New text stays clean (Priority: P3)

Someone adding a screen later finds a one-page guide with the rules and standard messages, and uses it.

**Why this priority**: Without it, the old habits come back with the next feature.

**Independent Test**: Follow the project's instructions for a screen change and see that they lead to the guide.

**Acceptance Scenarios**:

1. **Given** a new feature with interface text, **When** its author follows the project instructions, **Then** they are pointed to the guide before writing text and again when the screens are reviewed.

### Edge Cases

- A deleted line was the only text a control was described by: the control keeps a spoken description or name.
- Counts of one: "1 newsletter", not "1 newsletters", including the dialog that now leaves out saved newsletters. If every newsletter from a rejected sender is saved, the dialog says none will be deleted.
- If the count of saved newsletters can't be loaded, the reject dialog shows no number.
- Shorter text next to larger text sizes, and in dark and e-reader modes, must not leave gaps or misaligned rows.
- Text that appears in two places, such as the "too large to show" message, changes in both.
- Newsletters already stored with that message keep the old wording.
- Topic labels (spec 113) and newsletter font size (spec 114) are being built at the same time and add text of their own (see FR-015).

## Requirements *(mandatory)*

### Functional Requirements

**Accuracy**

- **FR-001**: Every entry marked "accuracy" in copy-decisions.md MUST be corrected as approved. These changes MUST be separate commits from the style edits.
- **FR-002**: The Privacy page MUST change only in the entries listed there (297, 304, 307). Its other paragraphs stay as they are.
- **FR-003**: The number of newsletters in the reject dialog, its button and the notice afterward MUST leave out saved newsletters, which are not deleted.

**Wording**

- **FR-004**: Every entry in copy-decisions.md MUST end up exactly as approved: deleted, shortened, reworded or kept.
- **FR-005**: The shorter lines listed at the top of copy-decisions.md MUST change with them.
- **FR-006**: No fact about deletion, Gmail access, who can see something, a limit or a time may be dropped from the place where the reader makes that decision.
- **FR-007**: Text outside the unchanged Privacy page paragraphs MUST follow this house style: sentence case; contractions, except in the Privacy page and serious warnings; no em dashes, and no semicolons outside the Privacy page; no "please", "sorry" or "oops"; "News reader" instead of "the app"; "we" only where a person acts, such as reviewing outlet requests.
- **FR-008**: Titles, labels and single-sentence text have no final period. Text of two or more sentences has them. Emails and the Privacy page keep normal punctuation.
- **FR-009**: Text MUST describe what the reader sees, not the server, background checks, passes or stored credentials. Admin and the Privacy page may name these where the reader needs them.
- **FR-010**: New and changed text SHOULD stay within these limits. Text covered by FR-006, and instructions with several required steps, may be longer.

  | Type | Limit |
  | --- | --- |
  | Screen or setting description | 12 words, and none by default |
  | Field hint | 10 words |
  | Empty screen | Title plus 12 words |
  | Error | 15 words |
  | Success message | 5 words, plus any consequence the reader must know |
  | Button | 3 words |

- **FR-011**: Repeated events MUST use one wording: "Couldn't save. Try again."; "Couldn't load [thing]"; "Couldn't open this link"; "Couldn't share the link. Try again."; "You're offline. Connect to the internet and try again."; "Reconnect Gmail to get new newsletters".

**Safety**

- **FR-012**: Apart from FR-003, nothing the app does may change: no new buttons, screens, settings or steps.
- **FR-013**: Every control MUST keep a clear spoken name, and errors MUST still be announced.
- **FR-014**: Tests that check wording MUST be updated to the approved wording, never removed or loosened.
- **FR-015**: Text added by other features that merge first MUST be brought in line with these rules and listed in copy-decisions.md before this feature is finished. Text those features changed MUST not be overwritten.

**Guide**

- **FR-016**: The repository MUST have a copy guide of about one page with the editing steps, house style, limits, standard messages and a few before and after examples. The project instructions and the screen review steps MUST point to it.

### Key Entities

- **Wording decision**: one entry in copy-decisions.md, with its number, where it shows, the current text, the proposed text and the decision (delete, shorten, reword, period only, keep), and whether it corrects something inaccurate.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: All 435 entries have a decision, and the finished app matches the approved wording for every one.
- **SC-002**: Total words across those entries fall by at least 20% (the proposal is 23%).
- **SC-003**: No statement about Gmail access, deletion or feed order in the app, emails or search preview contradicts what the app does.
- **SC-004**: Each repeated event in FR-011 has one wording across all reader screens.
- **SC-005**: Every deletion dialog still states what is deleted, what stays and whether it can be undone, wherever it does so today.
- **SC-006**: Chris reads the finished screens and finds no line he would call over-explained or AI-sounding.

## Assumptions

- "All such UI text" includes Admin, emails, alerts and text read aloud by screen readers.
- No mockups are needed: no layout is redesigned, only text changes. Recordings of the changed screens are made as usual.
- The nine Admin messages that come from the database (entries 359 and 428 to 435) keep their wording, final periods included. Only administrators see them, they are already short, and changing them needs a database change.
- Text inside readers' newsletters and news stories is not touched.
- The humanizer skill is used only as a last check on the final wording. It is built for longer writing.
- The list was made from main at 9aae3b9. It is checked again against main when the work starts.
- App store listings, documentation and the repository's own readme are out of scope.
