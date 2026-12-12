# Feature Specification: Split newsletters that share one sender address

**Feature Branch**: `050-shared-sender-address`

**Created**: 2026-12-12

**Status**: Approved by the coordinator, Dec 12, 2026 (under Chris's delegation); implemented

**UI impact**: none

<!--
  UI impact: does this feature change what any screen shows?
  none: no. minor: yes, small (no new screen). significant: new screens or a visible redesign;
  mockups (Design artifacts) must be exported to specs/NNN-slug/design/ with a README.md and approved
  by Chris before any UI code is written. `pnpm gate spec-check` enforces this.
-->

**Input**: User description: "Split newsletters that share one sender address (GitHub issue 89). Some publishers send several different newsletters from one From address: the New York Times sends NYT newsletters, Wirecutter and NYT Cooking all from nytdirect@nytimes.com. Today a newsletter sender is one row per reader and address (newsletter_senders unique on owner_id, address), and the Gmail worker looks senders up by address only and keeps the display name it saw first, so every email from that address is labelled with the first name seen ("NYT Cooking") and shares one approve/reject decision. Chris's fix: the first time a newsletter is ingested, use its sender name as today. If a different sender name later arrives from an address we already know, treat it as a new newsletter that needs its own approval on the senders page, instead of filing it under the existing one. A sender becomes the pair (address, sender name). Each pair has its own status (pending, approved, rejected), its own items, its own latest message link and its own image setting. Approval backfill and rejection deletion work per pair. Mail with no sender name counts as its own pair. Related earlier work: spec 020 (sender label from address), spec 035 (senders page review and approval), spec 040 (Gmail labels and read sync). Short name: shared-sender-address."

## Background

Chris filed [#89](https://github.com/cmhac/news-reader/issues/89) after trying the app. Some publishers send several different newsletters from one email address. The New York Times sends its own newsletters, Wirecutter and NYT Cooking all from `nytdirect@nytimes.com`, each with a different sender name in the From line ("The New York Times", "Wirecutter", "NYT Cooking").

The app keeps one newsletter sender per reader and email address. The Gmail worker looks a sender up by address alone and records the sender name only the first time it sees the address. So every email from `nytdirect@nytimes.com` appears in the feed as "NYT Cooking", the name that happened to arrive first, and all three newsletters share a single approve or reject decision. A reader who wants Wirecutter but not NYT Cooking cannot say so.

Chris's fix: keep using the sender name from the first email, as today. When an email arrives from a known address with a **different sender name**, treat it as a new newsletter that needs its own approval on the senders page.

## Clarifications

### Session 2026-12-12

Answered by the coordinator (Chris delegated Spec Kit decisions for this fix).

- Q: What happens to emails already filed under a first-seen name (stored emails do not record their From name)? → A: They stay where they are; no repair code. The quickstart tells Chris how to fix an affected address by hand: delete that sender in the database (its stored emails go with it), let new mail create one waiting sender per name, and approve each, which brings back its recent mail through the existing approval import (option A).
- Q: How strictly are sender names compared? → A: Ignoring letter case, trimming and collapsing spaces; the first-seen spelling is kept for display (option A).
- Q: Where does an email with no sender name go when its address already has named newsletters? → A: Its own newsletter for that address (shown by address), waiting for review (option A).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Each newsletter from a shared address shows under its own name (Priority: P1)

A reader gets NYT Cooking, Wirecutter and The New York Times newsletters, all from one address. After the fix, each newsletter appears in the feed, the senders page and the Sources list under its own sender name.

**Why this priority**: This is the bug. Wrong names make the feed misleading and hide which newsletter an email belongs to.

**Independent Test**: Run the Gmail worker against saved messages from one address with three different sender names and check that three separate senders exist, each named after its own From name, and that each message is filed under the sender whose name it carries.

**Acceptance Scenarios**:

1. **Given** the reader has no sender for `nytdirect@nytimes.com`, **When** an email from "NYT Cooking <nytdirect@nytimes.com>" is ingested, **Then** one sender named "NYT Cooking" is created, waiting for review, exactly as today.
2. **Given** a sender "NYT Cooking" exists for that address, **When** an email from "Wirecutter <nytdirect@nytimes.com>" is ingested, **Then** a second sender named "Wirecutter" is created for the same address, waiting for review, and the email is not filed under "NYT Cooking".
3. **Given** senders "NYT Cooking" and "Wirecutter" exist for that address, **When** another email from "NYT Cooking <nytdirect@nytimes.com>" arrives, **Then** it is filed under the existing "NYT Cooking" sender and no new sender is created.

---

### User Story 2 - Approve or reject each newsletter separately (Priority: P1)

The reader approves Wirecutter and rejects NYT Cooking, even though both come from one address. Only Wirecutter's mail is stored and shown; NYT Cooking's mail is never stored.

**Why this priority**: The point of review is to choose newsletters one by one. A shared decision forces the reader to take all or none.

**Independent Test**: With two senders on one address, approve one and reject the other, run the worker over messages from both, and check that only the approved one's messages are stored and that rejecting removes only the rejected one's stored mail.

**Acceptance Scenarios**:

1. **Given** "Wirecutter" is approved and "NYT Cooking" is rejected on the same address, **When** the worker sees new mail from both, **Then** only the Wirecutter mail is stored.
2. **Given** both are approved and have stored mail, **When** the reader rejects "NYT Cooking", **Then** only NYT Cooking's stored mail is deleted and Wirecutter's stays.
3. **Given** "NYT Cooking" is approved, **When** a new name ("The New York Times") first arrives from the same address, **Then** the new sender waits for review and is not approved automatically.
4. **Given** the reader approves a newly found sender on a shared address, **When** the next sync imports that sender's recent mail, **Then** only messages carrying that sender's name are filed under it; messages with other names from the address go to their own senders, following each one's own decision.

---

### User Story 3 - Per-newsletter settings and links stay separate (Priority: P2)

Things the app keeps per sender (the "always load images" setting, the "Open in Gmail" link to the newest message, unread counts and Mark all read on the Sources list, the feed filter by sender) apply to one newsletter, not to every newsletter on the address.

**Why this priority**: These already work per sender; they only need to keep working once one address can have several senders.

**Independent Test**: With two senders on one address, turn on "always load images" for one, open the senders page and check each "Open in Gmail" link and each Sources row count.

**Acceptance Scenarios**:

1. **Given** two senders on one address, **When** the worker stores a newer message for one of them, **Then** only that sender's "newest message" link changes.
2. **Given** two senders on one address, **When** the reader turns on "always load images" for one, **Then** the other keeps its own setting.

### Edge Cases

- **No sender name**: an email whose From line has only an address (no name) counts as its own newsletter for that address, separate from any named one. Two nameless emails from the address share one sender.
- **Same name, different spacing or capitals**: "NYT Cooking" and "nyt  cooking " are the same newsletter. Names are compared after trimming, collapsing inner spaces and ignoring letter case; the sender keeps the form of the name it was first seen with.
- **Long names**: names are cut to the existing 200-character limit before comparison, so a name that differs only after character 200 matches the stored one.
- **Encoded names**: names are compared after decoding (for example `=?UTF-8?...?=` headers), as today's display does.
- **Many senders per run**: several new names from one address in one sync each get their own sender; the worker's per-run cache must not mix them up.
- **Publisher renames a newsletter**: a slightly different name ("Wirecutter Deals") becomes a new sender waiting for review. This is accepted: the reader decides once.
- **Gmail read and label sync (spec 040)**: works per stored message, so it is unaffected by how senders are split.
- **Rejected sender on a shared address**: rejecting one name never stops mail with another name from that address being reviewed, stored or shown.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: A newsletter sender MUST be identified by the reader, the email address and the sender name together, so one address can have several senders.
- **FR-002**: When the worker sees a newsletter candidate whose address and name match no existing sender of that reader, it MUST create a new sender waiting for review, named with the name from that email.
- **FR-003**: When the address and name match an existing sender, the worker MUST file the email under that sender and follow that sender's decision (store it if approved, skip it otherwise).
- **FR-004**: Names MUST be compared after decoding, trimming, collapsing runs of spaces and ignoring letter case; a stored sender's displayed name MUST stay the form first seen.
- **FR-005**: An email with no sender name MUST be matched only to the address's nameless sender, and create one if there is none.
- **FR-006**: Each sender MUST keep its own status, decision time, stored mail, newest-message reference and "always load images" setting, independent of other senders on the same address.
- **FR-007**: When a sender is approved, the next sync's import of recent mail from its address MUST file each message under the sender matching that message's name, so approving one newsletter never stores mail of another unapproved newsletter on the same address.
- **FR-008**: Rejecting a sender MUST delete only that sender's stored mail.
- **FR-009**: A new name from an address that already has an approved or rejected sender MUST NOT inherit that decision; it waits for review.
- **FR-010**: The data contract MUST describe the new sender identity (contract version raised, generated types regenerated, fixtures added), and the database change MUST ship with database tests, as the contract rules require.
- **FR-011**: Existing senders MUST keep their identity, name, decision and stored mail through the change; no reader has to review an existing sender again because of it. Emails already filed under a first-seen name are not moved; the feature's quickstart MUST describe the manual fix (delete the sender, review the new per-name senders, let approval import recent mail again).
- **FR-012**: Every rule above MUST be covered by tests that run against saved messages, never live mail.

### Key Entities

- **Newsletter sender**: one newsletter a reader receives, identified by the reader, the From address and the From name (possibly empty). Holds the displayed name (first form seen), how it was detected, its review status and decision time, its newest message reference and its image setting. Several senders may share an address.
- **Newsletter item**: one stored email, belonging to exactly one sender (unchanged).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: For a saved set of emails from one address carrying three different sender names, 100% of stored emails show the sender name from their own From line.
- **SC-002**: A reader can approve one newsletter and reject another on the same address, and 0 emails of the rejected newsletter are stored after a sync.
- **SC-003**: After the change is deployed, 0 existing senders return to the review queue because of it.
- **SC-004**: Emails from addresses that only ever use one name behave exactly as before (same sender count, same names, same decisions) in the existing worker test suite.

## Assumptions

- Matching on the exact (normalised) name is what Chris asked for; no fuzzy matching or grouping of similar names.
- The senders page, feed and Sources list already show each sender by its name and work per sender, so no screen changes are needed. Two senders on one address appear as two rows, told apart by name.
- Items do not record the From name they arrived with, so emails already stored under the first-seen name stay where they are (clarification Q1); Chris fixes affected addresses by hand, consistent with his Dec 9 rule against backward-compatibility data code.
- The Gmail worker is the only writer of senders; the senders page only changes a sender's status and settings.
