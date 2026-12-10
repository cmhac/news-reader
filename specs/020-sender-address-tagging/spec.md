# Feature Specification: Sender address in newsletter tagging

**Feature Branch**: `020-sender-address-tagging`

**Created**: 2026-12-10

**Status**: Draft

**UI impact**: none

**Input**: User description: "I found a small bug: this email sender 4d48ac88-e8ea-4156-ab19-f6db489d0d90 was tagged as "other" but the word "newsletter" appears in the sender address. We should look at the sender address when tagging the senders."

## Clarifications

### Session 2026-12-10

- Q: Which label should a sender get when its address says "newsletter"? → A: A new label, "address" (Chris, Dec 10), not the existing "keyword". This needs a data contract change.
- Q: Which words in the sender address should count? → A: Only "newsletter" (Chris, Dec 10), matched anywhere in the address in any letter case. "news", "digest", "briefing" and similar do not count.
- Q: Should senders already recorded get relabelled to "address"? → A: No (Chris, Dec 10). No backward-compatibility code or data update in this feature; existing senders keep their label, and Chris fixes the few on dev by hand in Supabase once the "address" value exists.

## Background

The Gmail newsletter worker (spec 016) records each new newsletter candidate sender with a "detected as" label (substack, beehiiv, keyword or other) that tells the reader why the sender was picked up. The rules are checked in a fixed order and the first one that fires sets the label: (1) a known newsletter platform domain, (2) a List-Id header, (3) the word "newsletter" in the sender name, subject or headers, (4) newsletter markers in the body.

The sender `newsletter@headlineclub.org` ("Chicago Headline Club", sender record 4d48ac88-e8ea-4156-ab19-f6db489d0d90 on dev, first seen 2026-12-10) was recorded as "other" because its mail carries a List-Id header, so rule 2 fired before any rule looked at the word "newsletter" in the address. The mail was correctly picked up as a candidate; only the label is wrong. On dev on 2026-12-10, 3 of 26 recorded senders have "newsletter" in their address, and 2 of those are labelled "other".

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Sender address decides the label (Priority: P1)

When a newsletter arrives from an address that itself says it is a newsletter, such as `newsletter@headlineclub.org`, the reader sees that sender labelled "address", not "other", so the label explains why the sender was picked up.

**Why this priority**: This is the bug Chris reported. Labels are what the reader uses to judge a pending sender before approving or rejecting it.

**Independent Test**: Run the worker's detection on a saved message from `newsletter@headlineclub.org` that has a List-Id header, and check the sender is recorded with the address label instead of "other".

**Acceptance Scenarios**:

1. **Given** a candidate email from `newsletter@headlineclub.org` that also has a List-Id header, **When** the worker records the new sender, **Then** the sender's label is "address", not "other".
2. **Given** an email from `news@example.org` with no other newsletter signal, **When** detection runs, **Then** the outcome is the same as today (the address alone does not match, because "news" is not the word "newsletter").
3. **Given** an email whose sending domain contains the word, such as `editor@newsletter.example.com`, **When** detection runs, **Then** it is a candidate labelled "address".
4. **Given** an email from a Substack or beehiiv sending domain whose address also contains "newsletter", **When** detection runs, **Then** the platform label (substack or beehiiv) still wins, because it is more specific.

---

### User Story 2 - Address alone is enough to be a candidate (Priority: P2)

An email from an address containing "newsletter" is a newsletter candidate even when nothing else about it (name, subject, other headers, body) looks like a newsletter.

**Why this priority**: Today this already happens indirectly, because the From header value is among the headers rule 3 reads. Making the address an explicit rule keeps that behaviour if header handling changes, and makes it testable on its own.

**Independent Test**: A saved message from `newsletter@example.org` with a plain subject, no List-Id and a plain body is reported as a candidate labelled "address".

**Acceptance Scenarios**:

1. **Given** an email from `Newsletter@Example.org` (any letter case) with no other signal, **When** detection runs, **Then** it is a candidate labelled "address".

---

### Edge Cases

- The word appears only in the display name ("The Example Newsletter" <hello@example.org>): unchanged, rule 3 already labels it "keyword".
- The word is part of a longer token, such as `newsletters@`, `weeklynewsletter@` or `newsletter-bounces@`: it counts, matching the current rule 3, which matches "newsletter" anywhere in the text.
- The word appears only in Return-Path or Sender, not in From: only the From address is the sender address for this rule; Return-Path and Sender keep their current role in the platform-domain rule.
- A sender already recorded under the old label: its record is not changed by this feature, by code or by a data update (see FR-006).
- An email from a non-newsletter address whose body says "newsletter": unchanged (rule 4).

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Detection MUST check the sender's own From address (local part and domain, case-insensitive) for the word "newsletter", matched anywhere in the address as rule 3 matches it today.
- **FR-002**: The address check MUST run after the platform-domain rule and before the List-Id rule, so the order becomes: platform domain, sender address, List-Id, other header wording, body markers.
- **FR-003**: A sender found by the address check MUST be recorded with a new label, "address". The allowed label values become substack, beehiiv, address, keyword and other. Adding the value is a data contract change (schema, database type, fixtures and contract version), made by a contract change rather than by editing the contract from this feature's code.
- **FR-003a**: The `senders list` command MUST print the new label like the others.
- **FR-004**: An email whose sender address contains the word MUST be a newsletter candidate even when no other rule fires.
- **FR-005**: Every other detection outcome MUST stay as it is today: which emails are candidates, the platform list, the List-Unsubscribe and Gmail-category exclusions, and the rule that a non-candidate's body is never stored.
- **FR-006**: Sender records that already exist MUST NOT be changed by the worker or by a data update in this feature, and no backward-compatibility code is added; the new rule applies to senders recorded after it ships. A sender's decision is never changed (spec 016 FR-004).
- **FR-007**: The rule order and the address check MUST be covered by tests on saved messages, including a regression test built from the `newsletter@headlineclub.org` case (address plus List-Id header) with no real mail content.

### Key Entities

- **Newsletter sender**: per reader, an address, a display name, a detected-as label (substack, beehiiv, address, keyword, other) and a decision. This feature adds the "address" value and changes which label a new sender gets.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: In tests, 100% of candidate emails whose sender address contains "newsletter" and that are not from a listed platform domain are labelled "address", including those that also carry a List-Id header.
- **SC-002**: The set of emails reported as candidates in the existing detection tests is unchanged (no email gains or loses candidate status, other than the new address-only test).
- **SC-003**: After the change ships to dev, the next new sender whose address contains "newsletter" is recorded with the "address" label.

## Assumptions

- The label set is defined by the data contract (spec 007); the new "address" value goes through the contract-change process, and the worker change ships after or together with it.
- Broader words such as "news", "digest" or "briefing" are out of scope (Chris, Dec 10) because they would also match alert and promotional mail; they can be added later by a reviewed change.
- Existing dev senders with "newsletter" in their address (3 on 2026-12-10: 2 labelled "other", 1 "keyword") are relabelled by hand in Supabase by Chris after the "address" value exists; the label does not affect approval, storage or display.
- This touches only the detection code of the Gmail newsletter worker (spec 016). Spec 019 (Gmail worker error handling), in progress in another thread, changes the same worker; the two do not overlap in the detection rules, and this branch merges main in rather than rebasing.
- No screen shows the label yet; the sender command (`senders list`) prints it.
