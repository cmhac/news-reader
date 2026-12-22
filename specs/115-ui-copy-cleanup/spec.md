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

## Clarifications

### Session 2026-12-22

- Q: Should the Gmail wording be corrected now as its own fix, or in this feature? → A: In this feature (Chris).
- Q: How do we stop future work from bringing bad copy back? → A: Add a Claude skill to the repo on writing good UI copy, and enforce it in layers the way visual QA is enforced, including a pre-push hook, with agents told to run it any time they write UI copy (Chris). See User Story 3 and FR-016 to FR-025.
- Q: What should the Privacy page say about Gmail access? → A: Say what Google's permission covers, including changing and sending mail, and that News reader only adds a label and updates read marks (Chris, card). The text is entry 297.
- Q: How should the app describe the feed's order? → A: Don't describe it (Chris, card).

## Decisions for Chris

These are settled when Chris approves the spec. The recommended answer to each is written in.

1. **House style and length limits** (FR-007 to FR-010), including no final period on single-sentence text. These are recommendations from the report.
2. **A sentence in the project constitution** (FR-018) making the copy skill a rule for every change to interface text. Recommended, because every thread reads the constitution first and it outranks the other instructions.
3. **The wording itself.** Any line in copy-decisions.md can be changed by its number.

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

### User Story 3 - Bad copy can't creep back in (Priority: P1)

An agent adds a screen months from now. It is told to use the copy skill before it writes any text, and the skill walks it through the same steps this cleanup used. If the agent skips it, or writes text that breaks the rules, its work is stopped before it reaches Chris.

**Why this priority**: Chris asked for it. Without it, the next feature starts the problem again.

**How it is layered**: This follows visual QA, which has a skill, written instructions, a check when a Claude session tries to finish, and a check on every pull request. Visual QA's own pre-push check was removed in spec 065 because it depended on slow browser tests. Checking text takes seconds, so the copy check does run before a push.

| Layer | What it does | Works in project threads |
| --- | --- | --- |
| Copy skill | Teaches the method and produces a copy review | Yes |
| Project instructions, constitution and related skills | Tell agents to run the skill whenever they write or change interface text | Yes |
| Claude Code hooks | Remind the agent as soon as it edits interface text, and stop it finishing without a current copy review | No, local sessions only |
| Commit hook | Blocks changed text that breaks a rule a machine can check | Yes |
| Pre-push hook | Blocks a push when interface text changed and the copy review is missing or out of date | Yes |
| Pull request checks | Repeat both checks, so skipping a hook shows as a failure | Yes |

**Independent Test**: In a project thread, add a screen with an over-long, uncontracted error message and try to commit it, then push it without a review. Both are blocked with instructions that lead to the skill.

**Acceptance Scenarios**:

1. **Given** an agent about to write interface text, **When** it reads the project instructions, **Then** they tell it to run the copy skill first, whatever the size of the change.
2. **Given** changed text with an em dash, "could not" or a different wording for a standard error, **When** the agent commits, **Then** the commit is blocked and the message names the line, the rule and the skill.
3. **Given** a branch that changed interface text with no copy review, **When** the agent pushes, **Then** the push is blocked and the message says to run the skill.
4. **Given** a finished copy review, **When** any of the reviewed text changes again, **Then** the review is out of date. **When** only other code changes, **Then** it stays valid.
5. **Given** a branch that changed no interface text, **When** it is committed and pushed, **Then** the agent is not asked for a review.
6. **Given** a hook was skipped, **When** the pull request's checks run, **Then** they fail for the same reason.
7. **Given** a pull request that changes interface text, **When** Chris opens it, **Then** he can read every changed line, before and after, in one list.

---

### User Story 4 - The same problem always reads the same way (Priority: P2)

When something fails, the reader sees a short message in a familiar form that says what happened and what to do.

**Why this priority**: Errors are the largest group (128 entries) and the least consistent.

**Independent Test**: Trigger a failed save, a failed load and being offline on several screens and compare the messages.

**Acceptance Scenarios**:

1. **Given** a change that can't be saved on any reader screen, **When** it fails, **Then** the message is "Couldn't save. Try again."
2. **Given** a list that can't load, **When** it fails, **Then** the message is "Couldn't load" and the name of the thing, with the existing Try again button or a short instruction where there is no button.
3. **Given** a failure whose cause the app doesn't know, **When** the message shows, **Then** it doesn't guess at a cause.

---

### User Story 5 - Admin, emails and alerts match (Priority: P3)

Admin screens, the sign-in and invitation emails and the alerts follow the same rules.

**Why this priority**: Fewer people see Admin, and the emails are already short.

**Independent Test**: Open each Admin tab and dialog, and send each email to a test address, and compare with copy-decisions.md.

**Acceptance Scenarios**:

1. **Given** an administrator deleting an outlet or a user, **When** the dialog opens, **Then** every consequence it lists today is still there.
2. **Given** a sign-in or invitation email, **When** it arrives, **Then** it has the approved wording and its link and code still work.

---

### Edge Cases

- A deleted line was the only text a control was described by: the control keeps a spoken description or name.
- Counts of one: "1 newsletter", not "1 newsletters", including the dialog that now leaves out saved newsletters. If every newsletter from a rejected sender is saved, the dialog says none will be deleted.
- If the count of saved newsletters can't be loaded, the reject dialog shows no number.
- Shorter text next to larger text sizes, and in dark and e-reader modes, must not leave gaps or misaligned rows.
- Text that appears in two places, such as the "too large to show" message, changes in both.
- Newsletters already stored with that message keep the old wording.
- Text can change without a screen file changing: emails, alerts, database messages and the search preview count as interface text too.
- A rule can be wrong for one line, such as a newsletter's name that contains a semicolon, or a deletion warning that needs more words. The review records an exception with its reason, and the check accepts it.
- Text built from parts, or moved between files without changing, must not be reported as new or missed.
- A branch that was started before this feature merges gets the checks when it takes in main, for its own text only.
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

**Copy skill**

- **FR-016**: The repository MUST have a Claude skill for writing interface text. Its description MUST make agents use it whenever they write or change text a reader or administrator sees or hears, including errors, emails, alerts and screen reader names.
- **FR-017**: The skill MUST contain what this cleanup used: the editing steps (delete first, then one idea, point first, what the reader sees, everyday wording, read aloud, check it is true), the house style, the limits, the standard messages, the facts that may never be dropped, and before and after examples from this app. It MUST be the only copy of these rules; other instructions point to it.
- **FR-018**: The project instructions, the constitution, and the skills for visual QA and mockups MUST tell agents to run the copy skill any time they write or change interface text: when wording is proposed in a spec or mockup, when it is written in code, and after any later edit.
- **FR-019**: Running the skill MUST produce a copy review kept with the feature. It lists every changed line with its old and new text, the decision and any exception with a reason.

**Enforcement**

- **FR-020**: When a commit adds or changes interface text, a commit hook MUST check it against the rules a machine can judge: banned punctuation and words, missing contractions, final periods, standard messages and length. Unchanged text MUST NOT be reported.
- **FR-021**: When a branch changed interface text, a pre-push hook MUST block the push unless the copy review is complete and matches the current text.
- **FR-022**: The pull request checks MUST repeat FR-020 and FR-021 and be part of the one required result. On a draft, a missing or outdated review only warns, as with visual QA.
- **FR-023**: In local Claude Code sessions, a hook MUST remind the agent of the skill when it edits interface text, and another MUST stop it from finishing once without a current review. Every rule these hooks enforce MUST also be covered by FR-020 to FR-022, because project threads don't run them.
- **FR-024**: Every failure message MUST say which line and rule failed, how to fix it by running the skill, and not to weaken the check. The rules and limits MUST NOT be loosened, and existing text MUST NOT be excused in bulk, without Chris's approval.
- **FR-025**: The commit and pre-push checks MUST each add no more than 5 seconds. They MUST have tests, including one that shows each rule catching a bad example.

This feature's own text changes go through the skill and the checks, so the skill is built before the cleanup starts.

### Key Entities

- **Wording decision**: one entry in copy-decisions.md, with its number, where it shows, the current text, the proposed text and the decision (delete, shorten, reword, period only, keep), and whether it corrects something inaccurate.

- **Copy review**: the record the skill produces for one feature: the changed lines, old and new text, decisions, exceptions with reasons, and which version of the text it covers.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: All 435 entries have a decision, and the finished app matches the approved wording for every one.
- **SC-002**: Total words across those entries fall by at least 20% (the proposal is 23%).
- **SC-003**: No statement about Gmail access, deletion or feed order in the app, emails or search preview contradicts what the app does.
- **SC-004**: Each repeated event in FR-011 has one wording across all reader screens.
- **SC-005**: Every deletion dialog still states what is deleted, what stays and whether it can be undone, wherever it does so today.
- **SC-006**: Chris reads the finished screens and finds no line he would call over-explained or AI-sounding.
- **SC-007**: In a trial in a project thread, where Claude Code hooks don't run, each of these is stopped before a pull request can pass: a line that breaks a checkable rule, changed text with no review, and text edited after its review.
- **SC-008**: Changes with no interface text are never asked for a copy review.

## Assumptions

- "All such UI text" includes Admin, emails, alerts and text read aloud by screen readers.
- No mockups are needed: no layout is redesigned, only text changes. Recordings of the changed screens are made as usual.
- The nine Admin messages that come from the database (entries 359 and 428 to 435) keep their wording, final periods included. Only administrators see them, they are already short, and changing them needs a database change.
- Text inside readers' newsletters and news stories is not touched.
- The humanizer skill is used only as a last check on the final wording. It is built for longer writing.
- The list was made from main at 9aae3b9. It is checked again against main when the work starts.
- The checks can prove that a review exists and matches the text, and catch mechanical problems. They can't prove the writing is good or that a claim is true. The skill, and the before and after list Chris sees, cover that.
- App store listings, documentation and the repository's own readme are out of scope.
