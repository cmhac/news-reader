# Feature Specification: Review newsletters, easy to reach

**Feature Branch**: `092-review-newsletters`

**Created**: 2026-12-16

**Status**: Approved (Chris, Dec 16 2026, option C)

**UI impact**: significant

**Input**: User description: "Reviewing newsletter senders is annoying, because he has to click the small 'Newsletter senders' button to change them. Relabel it 'Review newsletters' and make reviewing and changing a sender much easier to reach." (Chris, Dec 14 2026 brain dump; Notion card https://app.notion.com/p/4364e2bd7cb381e099c9cd28e5ff62e9; GitHub issue 173.) Builds on specs 035 (senders page and search), 043 (senders banner above the feed), 052 (recent email previews for waiting senders), 055 and 081 (approved senders' options, now without the image switch), 057 (newsletter ⋯ menu, Stop following), 084 (Sources shows what you follow, with an add flow), 089 (approving fetches the last 30 days at once) and 091 (the app never looks in Gmail Spam).

## Context

When Gmail mail looks like a newsletter, its sender waits for the reader to approve or reject it. Today that decision lives on one screen, "Newsletter senders", reached in one of two ways:

- the "12 new newsletter senders to review" banner above the feed, which the reader can close, and
- a plain "Newsletter senders · 12 waiting" row at the top of the Newsletters list on Sources.

The row looks like any other list row, so it is easy to miss, and the name does not say what the reader does there. Changing a decision is harder still: to stop an approved newsletter from the Sources page the reader opens "Newsletter senders", switches to the Approved tab, finds the sender and taps Reject. The newsletter rows on Sources only open that newsletter's feed; the news outlet rows next to them (spec 084) already have a ⋯ menu or a swipe to stop following, so the two halves of the page behave differently.

This feature renames the screen to "Review newsletters", makes the review one obvious step from where the reader already is, and lets the reader change a newsletter decision from the place they see that newsletter. It does not change what approving or rejecting does (spec 089's 30-day fetch on approve, deletion on reject, the 5 text-only previews of spec 052) and it never looks in Gmail Spam (spec 091).

## Design choice

### Session 2026-12-16

- Q: Which mockup option (A Review gets its own tab, B one sender at a time, C review right on Sources)? → A: **C, review right on Sources** (Chris, decision card). The Newsletters part of Sources becomes the place to review: a "Review newsletters" heading with the waiting count, up to 3 waiting senders inline (each with Approve, Reject and a caret for its recent emails), then "See all N waiting", which opens the full review screen. Below that, "Your newsletters" lists approved newsletters, each with "Stop following" behind a swipe (phones) or a ⋯ button (computers), and a "Rejected senders · N" link at the end opens the full review screen at Rejected. The feed banner's Review opens Sources at that part. The full review screen ("Review newsletters": search, Waiting, Approved, Rejected, Reject all waiting) stays one tap away. The waiting count stays on the Sources tab and sidebar entry. Options A and B were not chosen.

## Clarifications

### Session 2026-12-16

- Q: Should "Your newsletters" on Sources list approved senders that have no stored newsletters yet? → A: Yes, list every approved sender (Chris). One with none stored shows "No newsletters yet" and can be opened or stopped like the rest; a sender approved inline appears there at once.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Find review in one step (Priority: P1)

Chris opens the app and sees that new newsletter senders are waiting. From the feed or from Sources, one clearly labelled control, "Review newsletters", with the number waiting, takes him straight to the senders he has not decided on, without hunting for a small row.

**Why this priority**: This is the complaint. If review stays hard to find, nothing else in the feature matters.

**Independent Test**: With 12 senders waiting, start on the feed and on Sources (phone and computer) and count the taps and the time to reach the first waiting sender's Approve button.

**Acceptance Scenarios**:

1. **Given** 12 senders wait, **When** the reader is on the feed, Sources or any other main screen, **Then** "Review newsletters" with the count 12 is visible without scrolling and one tap opens the waiting senders.
2. **Given** the reader closed the feed banner, **When** they open Sources (one tap, with the count on its tab), **Then** the waiting senders are at the top of it, each with Approve and Reject.
3. **Given** no sender waits, **When** the reader looks at the same places, **Then** no count shows, nothing urges them to review, and "Review newsletters" stays reachable so they can change past decisions.
4. **Given** the reader has not connected Gmail, **When** they open review, **Then** they see the existing "Newsletters come from your Gmail" message with Connect Gmail, and no count shows anywhere.

---

### User Story 2 - Decide quickly with enough to go on (Priority: P1)

Chris reviews a waiting sender. He can see who it is and what it sends (the recent email previews of spec 052) and approve or reject it with one tap, with Undo, and move straight on to the next.

**Why this priority**: Reaching review is only half the friction; each decision must stay one tap with the context to make it.

**Independent Test**: Approve one sender and reject another; check each takes one tap, shows Undo for a few seconds, and that the next waiting sender is in view.

**Acceptance Scenarios**:

1. **Given** a waiting sender, **When** the reader taps Approve, **Then** it is approved in one tap, Undo is offered, its last 30 days of newsletters start arriving at once (spec 089), and the waiting count drops by one.
2. **Given** a waiting sender, **When** the reader taps Reject, **Then** it is rejected in one tap with Undo, its stored previews are deleted (spec 052), and the count drops.
3. **Given** the reader wants to see what a sender sends, **When** they look at the sender, **Then** up to 5 recent subjects and first lines are shown or one tap away, and none of it comes from Gmail Spam (spec 091).
4. **Given** many senders wait, **When** the reader wants to clear them, **Then** "Reject all waiting" (spec 035) still exists, still asks first, and still offers Undo.

---

### User Story 3 - Change a newsletter where you see it (Priority: P2)

Chris is on Sources and sees a newsletter he no longer wants. He uses that row's ⋯ menu (or swipes it on a phone), chooses "Stop following", confirms, and it is gone, the same way he stops following a news outlet on the same page. He can also reach "Review newsletters" from there to bring back a rejected sender.

**Why this priority**: Changing a decision is the second half of the complaint, and today it takes four steps on another screen.

**Independent Test**: From Sources, stop following an approved newsletter in at most two taps plus the confirmation; then find it among rejected senders and approve it again.

**Acceptance Scenarios**:

1. **Given** an approved newsletter row on Sources, **When** the reader opens its ⋯ menu (computer) or swipes it left (phone), **Then** they see "Stop following" and, choosing it, the existing confirmation of spec 057 explains that its saved newsletters are removed and Gmail is not changed.
2. **Given** the reader confirmed, **When** the change saves, **Then** the row leaves Sources, the newsletter's items leave the feed, and the sender is listed as rejected in "Review newsletters".
3. **Given** a rejected sender, **When** the reader approves it in "Review newsletters", **Then** its last 30 days come back (spec 089) and it returns to the Newsletters list on Sources.
4. **Given** the reader is reading a newsletter, **When** they use its ⋯ menu, **Then** "Stop following this newsletter" works as today (spec 057), and its explanation names "Review newsletters" as the place to follow it again.

---

### User Story 4 - One name everywhere (Priority: P3)

Wherever the app talks about deciding on newsletter senders, it says "Review newsletters": the screen title, the Sources control, the feed banner's button and label, the navigation count's spoken label, setup's mention of it, and the Stop following explanation.

**Why this priority**: Consistency, cheap once the rest is done.

**Independent Test**: Search every screen (and screen-reader labels) for "Newsletter senders" and "Senders"; none remain as the name of the review place.

**Acceptance Scenarios**:

1. **Given** any screen, **When** the reader looks for the review place by name, **Then** it is called "Review newsletters" and no screen calls it "Newsletter senders".
2. **Given** a bookmark or link to the old senders address (with or without its Approved or Rejected group, or a search), **When** it opens, **Then** the reader lands on the same view of "Review newsletters".

---

### Edge Cases

- One sender waits: wording is singular ("1 newsletter to review").
- More than 99 senders wait: the count follows the app's existing badge rule.
- A sender is decided on another device while this one is open: the count and lists update the way they do today.
- The reader approves the last waiting sender: the count disappears everywhere at once, the feed banner goes away, and review shows its empty state ("No newsletters waiting") with a way to see approved and rejected senders.
- Offline or a save fails: the decision is put back and the existing "That change was not saved" message shows; nothing is lost.
- An approved sender has no stored newsletters yet (just approved, or nothing in 30 days): it is listed in "Your newsletters" with "No newsletters yet" and can be stopped there.
- Gmail needs reconnecting: the existing reconnect callout shows in review; decisions still save.
- E-reader mode (spec 087): every control works with taps alone (no swipe needed), and paging does not hide the Approve and Reject buttons.
- A future newsletter classifier may mark senders as likely newsletters or not: the design leaves room for one short line of reason on a waiting sender and for a "suggested" ordering, without adding any control now.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001 (layout)**: The Newsletters part of Sources MUST start, when senders wait, with a "Review newsletters" heading showing the waiting count and up to 3 waiting senders, newest first, each with Approve, Reject and its recent emails behind a caret; when more than 3 wait, a "See all N waiting" row MUST open the full review screen at Waiting. Below it, "Your newsletters" MUST list the approved newsletters, and a "Rejected senders · N" row MUST open the full review screen at Rejected. When none wait, the waiting part MUST not show.
- **FR-001a**: Deciding a waiting sender inline MUST take it out of the inline list at once, bring the next waiting sender up into view, and update the count everywhere.
- **FR-001b**: The feed banner's Review and the Sources tab MUST open Sources with the review part in view.
- **FR-002**: The place where the reader approves and rejects newsletter senders MUST be named "Review newsletters" in every visible label and screen-reader label; the name "Newsletter senders" MUST NOT appear as the name of that place.
- **FR-003**: When at least one sender waits and Gmail is connected, "Review newsletters" MUST show the waiting count and MUST be reachable in one tap from the feed (banner or Sources tab) and shown at the top of Sources, on phones and computers, without scrolling.
- **FR-004**: The feed banner (spec 043) MUST keep its rules (shows when senders wait, closes until more wait) and its action MUST open "Review newsletters" at the waiting senders; its wording MUST use the new name.
- **FR-005**: When no sender waits, the full review screen MUST stay reachable from Sources through the "Rejected senders" row (so past decisions can be changed and searched), and nothing MUST show a count or any prompt.
- **FR-006**: Approving or rejecting a waiting sender MUST take one tap, MUST offer Undo as today, and MUST keep today's effects (spec 089 fetch on approve; spec 052 preview deletion on reject).
- **FR-007**: A waiting sender's recent email previews (spec 052) MUST be shown with the sender or be one tap away, and MUST never include mail from Gmail Spam (spec 091).
- **FR-008**: Each approved newsletter row in the Newsletters list on Sources MUST offer "Stop following" the same way news outlet rows do (spec 084: swipe left on touch screens, a ⋯ button otherwise), using the spec 057 confirmation, and on success MUST remove the row and treat the sender as rejected.
- **FR-008a**: "Your newsletters" MUST list every approved sender, including one with no stored newsletters, which shows "No newsletters yet"; a sender approved from the review part MUST appear there at once.
- **FR-009**: A rejected sender MUST remain findable in "Review newsletters" and approvable again, with the existing note that approving brings back the last 30 days.
- **FR-010**: Search across waiting, approved and rejected senders (spec 035) MUST still be available in "Review newsletters".
- **FR-011**: "Reject all waiting" (spec 035) MUST remain, ask before acting, and offer Undo.
- **FR-012**: Old addresses of the senders screen, with their group and search, MUST keep working and open the matching view of "Review newsletters".
- **FR-013**: Every new or changed control MUST work by tap or click alone (no swipe-only action), with a visible label or an accessible name, at 44 px or larger, in light, dark and e-ink modes.
- **FR-014**: The feature MUST NOT add any new setting or toggle.
- **FR-015**: The design MUST leave room for a later newsletter classifier (a short reason line on a waiting sender, and a different order of waiting senders) without requiring it now; nothing in this feature depends on one.
- **FR-016**: The privacy text MUST stay accurate; if any wording that names the senders screen appears there, it MUST use the new name.

### Key Entities

- **Newsletter sender**: an email sender that looks like a newsletter, with a status per reader (waiting, approved, rejected), a name, an address, when it was first seen, and for waiting senders up to 5 text-only previews. Unchanged by this feature.
- **Waiting count**: how many of the reader's senders are waiting. Unchanged; shown in new places.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: From the feed or Sources, with senders waiting, the reader reaches the first waiting sender's Approve button in 1 tap (today: 1 from the banner if not closed, 1 from a small Sources row that must be found).
- **SC-002**: From Sources, the reader stops following an approved newsletter in 2 taps plus the confirmation (today: 4 taps plus the confirmation, on another screen).
- **SC-003**: Approving or rejecting each waiting sender takes exactly 1 tap, and reviewing 10 waiting senders takes under 1 minute when the reader knows what they want.
- **SC-004**: No screen or screen-reader label calls the review place "Newsletter senders".
- **SC-005**: Chris, trying it on his phone and computer, no longer finds reviewing or changing a sender annoying (his own check on dev after merge).

## Assumptions

- "Changing a sender" means approving, rejecting (stop following) or bringing back a sender. No other per-sender setting exists now that images always load (spec 081).
- Stop following from Sources is the same action as Reject on an approved sender and as Stop following in the newsletter ⋯ menu (spec 057): saved newsletters are removed, Gmail is unchanged.
- The waiting count, its live updates and the banner's close rule are reused as they are.
- No database or contract change is expected; this is a client change. If the chosen option needs one, the plan adds it in this pull request.
- Setup (spec 062) keeps its own review step; only its wording that names the place changes.
