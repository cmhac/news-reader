# Feature Specification: Cleaner newsletter preview text

**Feature Branch**: `060-newsletter-preview-text`

**Created**: 2026-12-12

**Status**: Draft. Chris approved the approach on Dec 12, 2026; waiting for his approval of this spec

**UI impact**: none

<!--
  UI impact: does this feature change what any screen shows?
  none: no. minor: yes, small (no new screen). significant: new screens or a visible redesign;
  mockups (Design artifacts) must be exported to specs/NNN-slug/design/ with a README.md and approved
  by Chris before any UI code is written. `pnpm gate spec-check` enforces this.
-->

**Input**: User description: "Cleaner newsletter preview text (issue #113). Newsletter cards in the feed show a preview built from the first 300 characters of the email's plain-text version with no filtering, so it is full of links and boilerplate. Chris approved this approach: take the email's hidden preview line (preheader), cleaned of padding characters and a trailing date, skipped if it only repeats the subject; otherwise the first real paragraph of the body; then Gmail's own snippet cleaned; then nothing. Previews are plain text, about 200 characters at most, cut at a sentence or word boundary. Existing newsletter items are backfilled from their stored bodies. Tests use anonymized real examples. No visible UI change beyond the text itself."

## Background

Chris noticed that many newsletter cards in the feed show "a pretty ugly preview with a lot of links". Research on 28 real newsletters from 13 senders on dev ([findings](https://claude.ai/artifact/9kRiZLUuxvtZUvqm2pQFDQ)) found that none of today's previews was clean. The app keeps the first 300 characters of the email's plain-text version, and newsletter platforms put their clutter at the top of that version: "View this post on the web at https://…" (Substack), "View image: (https://…)" (beehiiv), image names with long tracking links (HubSpot), "View in browser", "Presented by", bylines, the subject and sender repeated, and rows of invisible padding characters.

Almost every newsletter also carries a short preview line written by its editors for inbox apps, hidden at the top of the email. Using that line, with a fallback to the first real paragraph, gave a clean preview for all 28 examples. Chris approved that approach on Dec 12, 2026.

The preview is the grey text under the subject on a newsletter card. The card layout does not change; only the words in it do.

## Clarifications

### Session 2026-12-12

Answered by the coordinator.

- Q: How should newsletters already stored get their clean preview? → A: The Gmail worker cleans them up by itself, a batch per run, and records on each stored newsletter which version of the preview rules produced its preview, so a later change to the rules re-runs the clean-up automatically (option B). This needs one new field on the stored newsletter body, with a database test.
- Q: Should the app add more text after a very short preview line, such as "Plus: 🐢 Serious skepticism"? → A: No; a usable preview line is used as-is (option A).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - New newsletters get a clean preview (Priority: P1)

A new issue of a newsletter arrives. In the feed, under its subject, the reader sees the newsletter's own one-line teaser, such as "From telling reporters to 'drop dead' to hurling profanity-laced insults, a growing number of MAGA lawmakers are taking their cues from Donald Trump…", instead of "---------- View image: (https://media.beehiiv.com/…)".

**Why this priority**: This is the request. Every new newsletter is affected.

**Independent Test**: Ingest each of the anonymized real examples and check that the stored preview equals the expected clean text, with no web address, no "view in browser"-style boilerplate, no repeat of the subject and no invisible characters.

**Acceptance Scenarios**:

1. **Given** a newsletter with a hidden preview line, **When** it is ingested, **Then** its preview is that line, with padding characters removed.
2. **Given** a newsletter whose hidden preview line ends with a date such as "| Friday, December 11, 2026", **When** it is ingested, **Then** the date is not part of the preview.
3. **Given** a newsletter whose hidden preview line is the same as its subject, **When** it is ingested, **Then** that line is not used and the next source is tried.
4. **Given** a newsletter without a usable hidden preview line (for example a receipt or a welcome note), **When** it is ingested, **Then** its preview is the first real paragraph of the email: one with enough words that is not mostly links and is not boilerplate.
5. **Given** a newsletter where neither of those gives anything, **When** it is ingested, **Then** its preview is Gmail's own short excerpt with padding removed, and if that is empty too, the card shows no preview.

---

### User Story 2 - Newsletters already in the feed are cleaned up (Priority: P2)

The reader opens the feed after the change ships. Within the first few runs of the Gmail worker, newsletters that arrived before it also show clean previews, without anything being fetched again from Gmail and without anyone running a command.

**Why this priority**: Without it the feed keeps ugly previews for older newsletters, which is where the reader notices the problem today. It is second because new mail matters more over time.

**Independent Test**: With newsletters stored the old way, run the worker's clean-up step and check that each preview now matches what a fresh ingest of the same email would produce, that each is marked with the current rules version, and that running it again changes nothing.

**Acceptance Scenarios**:

1. **Given** newsletters stored with old-style previews and their stored email bodies, **When** the worker runs, **Then** a batch of them has its preview recomputed from the stored body with the same rules as for new mail, and each is marked with the current rules version.
2. **Given** more stored newsletters than one batch, **When** the worker runs several times, **Then** every one is eventually cleaned up and none is processed twice for the same rules version.
3. **Given** every newsletter is marked with the current rules version, **When** the worker runs, **Then** no preview changes.
4. **Given** a newsletter whose stored body was replaced by the "too large to show here" note, **When** the clean-up reaches it, **Then** its existing preview is kept and it is marked as done.
5. **Given** the rules version is raised in a later change, **When** the worker runs, **Then** the clean-up runs again over all stored newsletters.

---

### Edge Cases

- A preview line made only of padding characters, or shorter than a few words of real text, is treated as missing.
- A preview line longer than the limit is cut at the end of a sentence if one ends late enough, otherwise at a word boundary, with "…" added.
- A preview that still contains a web address after cleaning has the address removed; if nothing meaningful is left, the next source is tried.
- An email with only a plain-text version and no HTML falls back to the first real paragraph of that text, and then to Gmail's excerpt.
- Text in the email that is hidden but is not a preview line (for example tracking text deep in the body) is not used; only hidden text near the start of the email counts.
- Personal details in the email (the reader's name or email address in a receipt) may appear in the preview exactly as they would in the email itself; previews are only shown to the reader who owns the newsletter, as today.
- News items and Bluesky posts are not touched.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: For each newsletter it ingests, the system MUST choose the preview from these sources in order, using the first that yields usable text: (1) the email's hidden preview line, (2) the first real paragraph of the email body, (3) Gmail's own excerpt of the message, cleaned. If none yields usable text, the newsletter has no preview.
- **FR-002**: The hidden preview line MUST be found among the first elements of the email body that are hidden from view or marked as a preview or preheader. Hidden text later in the body MUST NOT be used.
- **FR-003**: Before any text is used as a preview, the system MUST remove invisible padding characters (such as zero-width characters, the combining grapheme joiner, direction marks, byte-order marks and non-breaking spaces), decode HTML entities and collapse whitespace.
- **FR-004**: The system MUST drop a trailing date in the form "| Weekday, Month D, YYYY" from a hidden preview line.
- **FR-005**: The system MUST NOT use a candidate that, after cleaning, is the same as the subject (ignoring case and spacing) or has fewer than 15 characters.
- **FR-006**: A "real paragraph" MUST have at least 8 words, MUST have less than half of its text in links, MUST NOT contain a web address, and MUST NOT be boilerplate: "view in browser" or "view on the web" lines, "presented by" or "sponsored by", bylines, date lines, unsubscribe or preference text, paywall or upgrade offers, social-media follow prompts, photo credits and similar.
- **FR-007**: A preview MUST be plain text of at most 200 characters. Longer text MUST be cut at the last sentence end in the second half of the limit, otherwise at the last word boundary, followed by "…".
- **FR-008**: A preview MUST NOT contain a web address.
- **FR-009**: Each stored newsletter body MUST record the version of the preview rules that produced its newsletter's preview (empty for newsletters stored before this feature). New newsletters MUST be recorded with the current version when stored.
- **FR-010**: On every run, the Gmail worker MUST recompute, for a limited batch (default 50) of stored newsletters whose recorded version is empty or older than the current one, the preview from the stored email body using FR-001 to FR-008, without contacting Gmail, then record the current version. Where only Gmail's excerpt would be left, the clean-up leaves the preview empty. It MUST be safe to run more than once and MUST NOT stop the rest of the run if one newsletter fails.
- **FR-013**: The clean-up MUST leave the preview unchanged for newsletters whose stored body is the "too large to show here" note, and still record the current version.
- **FR-014**: Raising the rules version in code MUST make the clean-up run again over every stored newsletter, with no other change.
- **FR-015**: A usable hidden preview line is used as-is, however short (above the minimum in FR-005); no body text is appended to it.
- **FR-011**: The change MUST NOT alter how news items or Bluesky posts get their descriptions, the stored email bodies, or any other field of a newsletter.
- **FR-012**: The tests MUST include anonymized real newsletter examples from at least the senders in the research sample (Substack, beehiiv, HubSpot, Axios, NYT and a transactional email), with their expected previews.

### Key Entities

- **Newsletter item**: an email from an approved sender shown in the feed. Its preview (description) is the only item field this feature changes.
- **Stored newsletter body**: the copy of the email kept for the reader. It is the input for the clean-up and gains one field: the preview rules version that produced the item's preview (empty until processed).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: On the anonymized real examples (at least 20, from at least 10 senders), every preview is clean: no web address, no "view in browser"-style boilerplate, no repeat of the subject, no invisible characters. Today 0 of 28 are clean.
- **SC-002**: Within a few worker runs after this ships to dev, no newsletter preview in the feed contains a web address or "View this post on the web".
- **SC-003**: Every preview is 200 characters or fewer and never ends in the middle of a word.
- **SC-004**: Ingesting a newsletter takes no noticeably longer than today (the preview step adds well under a second per email).

## Assumptions

- The preview is the existing description field on newsletter items. The only data change is the rules-version field on the stored newsletter body (a contract and migration change made in this feature).
- Gmail's excerpt is already read by the worker for each message, so using it as a last fallback costs nothing extra.
- The worker runs every 10 minutes, so a batch of 50 clears the few hundred stored newsletters on dev within about an hour.
- No outside service (such as an AI model) is used; all text stays within the app.
- The card shows the preview as today (it already trims long text visually); no screen or style changes.
