# Feature Specification: Newsletter classifier v1 and "Add a newsletter" search

**Feature Branch**: `095-newsletter-classifier-search`

**Created**: 2026-12-17

**Status**: Approved (Chris, Dec 17 2026; placement B, private model storage)

**UI impact**: significant

**Input**: User description: "Ship the gradient-boosted model at the 95% recall setting as v1. When we do this, users need a way to add a sender the classifier may have missed: option 1, search your inbox. An 'Add a newsletter' search on Review newsletters: you type a name or address, we look up matching senders in your Gmail, and you tap Add. Nothing new is stored. UI mockups in the spec." (Chris, Dec 17 2026, project chat.) Builds on specs 016 and 020 (newsletter detection rules), 050 (one sender per address and name), 052 (text-only previews of waiting senders), 089 (approving fetches the last 30 days at once), 091 (the app never looks in Gmail Spam) and 092 (Review newsletters on Sources). The model comes from the Dec 17 classifier experiments (gold set of 301 dev senders, frozen dev/test split, gradient-boosted trees; project files `newsletter-classifier/`).

## Context

When mail arrives in a reader's Gmail, the worker decides whether its sender might be a newsletter. Today that decision is five fixed rules, tried in order: a newsletter platform domain (Substack, beehiiv and a few more), "newsletter" in the From address, a mailing-list header, "newsletter" in the name, subject or headers, and body markers such as "View in browser". Any match puts the sender in "Review newsletters" for the reader to approve or reject.

The rules catch nearly every real newsletter, but they also catch a lot of mail that is not one. Of the 301 senders the rules suggested to the two dev readers, 217 were not newsletters (shop promotions, account notices, brand marketing), so most of a reader's review time goes to rejecting noise. On Dec 17 a gradient-boosted model, trained on those 301 senders labelled by hand, was tested on 80 senders it had never seen. At the cut-off chosen on the training senders for 95% recall, it kept 21 of the 22 real newsletters and dropped 34 of the 58 non-newsletters. Chris chose this model as v1 because a missed newsletter is much worse than one extra sender to reject.

Any model will still miss some newsletters, so the reader needs a way to add one. Chris chose a search of the reader's own Gmail: the reader types a name or address, sees the matching senders, and taps Add. Search results are looked up live and never stored.

## Decisions

### Session 2026-12-17

- Q: Where are the model file and the labelled senders kept? → A: **Private storage** (Chris, decision card). Training code and tests live in the repository; the labelled set and the model file stay private, and the worker loads the model from private storage (FR-012).
- Q: Which placement for the Gmail search (A, a separate "Add a newsletter" panel; B, one search for your senders and Gmail)? → A: **B, one search for both** (Chris, decision card). The existing "Search senders" box on the full Review newsletters screen becomes "Search your senders and Gmail". Matches among the reader's senders show at once with their usual actions; below them, an "In your Gmail" group lists senders new to the reader, each with recent subjects and Add. A "Missing a newsletter?" row in the Newsletters part of Sources opens that screen with the search box focused. Option A was not chosen.

## Clarifications

### Session 2026-12-17

- Q: When the model ships, what happens to senders already waiting for review? → A: Leave them waiting (Chris). No one-time re-scoring; existing waiting senders and their previews stay until the reader decides (FR-005).
- Q: How far back should the Gmail search look for senders? → A: The last 3 months (Chris). Only senders with mail in that window are found; a quieter newsletter can still be added once it sends again (FR-014).
- Q: The ship check missed SC-001 (19 of 22 test newsletters kept, 37 of 58 others dropped, the same with the body blanked). Ship anyway? → A: Ship it at the 95% setting (Chris). SC-001's recall target is not met by v1; the reader's Gmail search (US2) is the way to add a missed newsletter.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Fewer senders that are not newsletters to review (Priority: P1)

Chris connects Gmail (or keeps using it) and new senders arrive in Review newsletters. Most of the shop promotions and account notices that used to wait there no longer appear, while real newsletters still do. He spends his review time on senders that are plausibly newsletters.

**Why this priority**: This is what the classifier is for, and it works with no new screen.

**Independent Test**: Run the worker's sender decision over the held-out labelled senders and over a recorded set of sample emails; count how many real newsletters and how many non-newsletters would wait for review, compared with the rules alone.

**Acceptance Scenarios**:

1. **Given** an email from a new sender on a newsletter platform domain (for example Substack or beehiiv), **When** the worker processes it, **Then** the sender waits for review whatever the model scores.
2. **Given** an email from a new sender that the other rules would have suggested, **When** the model scores it at or above the shipped cut-off, **Then** the sender waits for review as today.
3. **Given** the same, **When** the model scores it below the cut-off, **Then** the sender does not wait for review, and nothing about that sender or that email is stored.
4. **Given** a sender was not suggested before, **When** a later email from it scores at or above the cut-off, **Then** the sender waits for review from then on.
5. **Given** a sender the reader already approved, rejected or has waiting, **When** new mail from it arrives, **Then** the model does not change that decision; it behaves as today.

---

### User Story 2 - Add a newsletter the app missed (Priority: P1)

Chris subscribes to a newsletter that never shows up in the app. In Review newsletters he types part of its name or address, sees the matching senders from his Gmail with a few recent subject lines each, and taps Add on the right one. It joins Your newsletters at once and its last 30 days of newsletters start arriving.

**Why this priority**: A classifier tuned for recall still misses some newsletters (about 1 in 20 on the test set), and before this feature the reader had no way to fix a miss.

**Independent Test**: With a sender in Gmail that the app has never suggested, search for it by part of its name and by part of its address, add it, and check it is approved and its recent newsletters arrive; check nothing was stored for the other senders the search showed.

**Acceptance Scenarios**:

1. **Given** Gmail is connected, **When** the reader types at least 2 characters of a name or address and the search runs, **Then** they see, within a few seconds, the senders in their Gmail whose name or address matches, each with its name, address, the date of its newest email and up to 3 recent subject lines.
2. **Given** a matching sender the app does not know, **When** the reader taps Add, **Then** the sender is approved in one tap, with Undo, appears in Your newsletters at once, and its last 30 days of newsletters are fetched straight away (spec 089).
3. **Given** a matching sender that is already approved, **When** it shows in results, **Then** it is marked "Following" and has no Add button.
4. **Given** a matching sender that is waiting for review, **When** it shows in results, **Then** it offers Approve (the same action as on Review newsletters).
5. **Given** a matching sender the reader rejected before, **When** it shows in results, **Then** it offers "Add again", which approves it and brings back its last 30 days, as approving a rejected sender does today.
6. **Given** the search finds nothing, **When** results return, **Then** the reader sees "No senders in your Gmail match 'xyz'" with a hint to try part of the address.
7. **Given** the reader leaves the search or closes the app, **When** they come back, **Then** the earlier results are gone; nothing about the senders they did not add was kept.

---

### User Story 3 - Find the search when you need it (Priority: P2)

Chris thinks "this newsletter should be here". From the Review newsletters part of Sources he sees "Missing a newsletter?" and reaches the search in one tap, on phone and computer.

**Why this priority**: The search only helps if a reader who is missing a newsletter can find it.

**Independent Test**: From Sources on phone and computer, with and without senders waiting, count the taps to reach a focused search box that looks in Gmail.

**Acceptance Scenarios**:

1. **Given** Gmail is connected, **When** the reader opens Sources, **Then** the Newsletters part shows "Missing a newsletter?" with an "Add a newsletter" action whether or not senders wait, and one tap opens the search with the text box focused.
2. **Given** Gmail is not connected, **When** the reader looks for the search, **Then** it is not offered; the existing "Newsletters come from your Gmail" message with Connect Gmail shows instead.
3. **Given** Gmail needs reconnecting, **When** the reader opens the search, **Then** they see the existing reconnect callout and the search does not run until they reconnect.

---

### User Story 4 - The model is reproducible and replaceable (Priority: P3)

Chris (or a later thread) can retrain the model from the labelled senders with one command, get the same model and the same reported quality, and ship a new version by changing one versioned file, without touching the worker's code.

**Why this priority**: v1 is a starting point; the labels and the model will change as more senders are labelled.

**Independent Test**: Run the training command on the labelled set twice and compare the model files and the reported recall and precision; swap in a model with a different version and check the worker logs that version.

**Acceptance Scenarios**:

1. **Given** the labelled senders, **When** the training command runs, **Then** it produces the model, its cut-off for 95% recall and a short quality report (recall, precision and counts on the held-out senders) that match a second run exactly.
2. **Given** a new model version is shipped, **When** the worker starts, **Then** it uses that version, and every sender it suggests records which model version and score suggested it.

---

### Edge Cases

- An email from a new sender has no text body (images only): the model scores it on name and address alone, as it was trained to; platform-domain senders still always wait.
- The model file is missing or cannot be loaded: the worker falls back to today's rules (every rule match waits) and logs the failure, so no newsletter is lost; it does not stop ingesting.
- Two senders share one address with different names (spec 050): the model scores each name and address pair on its own, and the search lists them as separate results.
- The search term is a whole address: results show that sender alone if it has mail.
- The search matches many senders (for example "news"): at most 10 senders show, newest first, with a line asking for a longer search.
- The matching mail is only in Gmail Spam or Trash: it is not searched or shown (spec 091).
- A newsletter's newest email is older than 3 months: the search does not find it; the "no match" message says the search covers the last 3 months.
- A matching sender's newest email is older than 30 days: Add still approves it; it shows "No newsletters yet" in Your newsletters until new mail comes (spec 092).
- The reader adds a sender whose mail is not a newsletter (for example a shop): it is approved as asked; they can stop following it the usual way.
- The reader adds a sender on one device while another device is open: lists update the way approvals do today.
- Gmail limits or a network failure stop the search: the reader sees "Couldn't search your Gmail. Try again." with a Try again button; nothing is stored.
- The reader types fast: one Gmail lookup runs after they pause or press Search, not one per keystroke.
- E-reader mode: the search and Add work with taps alone.

## Requirements *(mandatory)*

### Functional Requirements

**Classifier (worker)**

- **FR-001**: When the worker sees mail from a sender the reader has no decision on, a newsletter platform domain match (rule 1 today) MUST put the sender in review as today.
- **FR-002**: For a sender that only the other rules (2 to 5 today) match, the worker MUST score it with the shipped model, from the sender's display name, address and that email's subject, snippet and text, and MUST put it in review only if the score is at or above the shipped cut-off.
- **FR-003**: Senders below the cut-off MUST NOT be stored in any form (no sender row, no preview, no mail, no score), and their mail MUST NOT be stored, consistent with the rule that mail which is not a newsletter is never stored.
- **FR-004**: A later email from a sender that was not suggested MUST be scored again on its own, and MUST put the sender in review if it reaches the cut-off.
- **FR-005**: The model MUST NOT change existing decisions: approved, rejected and waiting senders, and their mail, MUST behave as today. Senders already waiting when this ships stay waiting and are never re-scored; the reader decides on them as today.
- **FR-006**: The model MUST run on the project's own hosting (the Gmail worker, and the project's own server function for the app's first Gmail pass), with no call to any outside AI, language model or classification service, and MUST NOT send mail content anywhere.
- **FR-007**: The shipped cut-off MUST be the one that keeps at least 95% of the labelled newsletters in the model's training senders (chosen on held-out folds, never on the test senders), and MUST be stored with the model version, not in code.
- **FR-008**: Each sender the worker puts in review MUST record how it was found (platform rule, model, or added by the reader) and, when the model was used, the model version and score.
- **FR-009**: If the model cannot be loaded or fails on an email, the worker MUST fall back to today's rules for that email (suggest on any rule match), log a count of fallbacks with no addresses or mail text, and keep running.
- **FR-010**: Worker logs MUST NOT contain the address, name or mail text of a sender that was not suggested; they MAY contain counts (scored, suggested, not suggested, fallbacks) per run.
- **FR-011**: A single training command MUST rebuild the model, its cut-off and a quality report from the labelled senders, with fixed random seeds, so two runs give the same result.
- **FR-012**: The labelled senders and the trained model file MUST be kept in private storage (the project's private files and a private storage bucket on each environment), never in the repository, because the repository is public and the model's word list is learned from real email text and sender names. The repository MUST hold only the training code, its tests (on made-up fixture senders) and the model version the worker expects; the worker MUST fetch that model version from private storage when it starts (Chris, Dec 17).

**Add a newsletter (client and Gmail lookup)**

- **FR-013**: Where Gmail is connected, the reader MUST be able to search their own Gmail for senders by part of a name or address, through the existing search box on the Review newsletters screen ("Search your senders and Gmail"), reached in one tap, with the box focused, from the "Missing a newsletter?" row in the Newsletters part of Sources. Matches among the reader's own senders MUST show first, at once; senders new to the reader MUST follow in an "In your Gmail" group once the lookup returns.
- **FR-014**: The search MUST run after at least 2 characters and a pause or Search press, MUST look only at the reader's own mail from the last 3 months, outside Spam and Trash (spec 091), and MUST return at most 10 senders, newest first, each with name, address, newest email date and up to 3 recent subject lines.
- **FR-015**: Each result MUST show the reader's current relationship to that sender: not known (Add), waiting (Approve), approved ("Following", no action) or rejected ("Add again").
- **FR-016**: Add and Add again MUST approve the sender exactly as approving a waiting sender does: one tap, Undo offered, listed in Your newsletters at once, and its last 30 days fetched straight away (spec 089). The sender MUST be recorded as added by the reader.
- **FR-017**: Search results, including names, addresses and subject lines of senders the reader did not add, MUST NOT be stored on the server, in the browser's storage or in logs, and MUST be cleared when the reader leaves the search.
- **FR-018**: When the search fails (Gmail limit, network, expired access), the reader MUST see a plain message with Try again, or the existing reconnect callout when Gmail needs reconnecting; nothing is stored.
- **FR-019**: Every new control MUST work by tap or click alone, have a visible label or accessible name, be 44 px or larger, and be checked in light, dark and e-ink modes; the search box MUST have a clear button and announce result counts to screen readers.
- **FR-020**: The feature MUST NOT add any setting or toggle (no switch to turn the model on or off for readers).
- **FR-021**: The privacy page MUST say, in plain words, that the app decides which senders to suggest with its own model running on its own servers, that nothing is kept about senders it does not suggest, and that searching Gmail to add a newsletter keeps nothing about senders the reader does not add.

### Key Entities

- **Newsletter sender** (existing): one per reader, address and name. Gains how it was found (platform rule, model, or added by the reader; today's `detected_as` values stay for existing rows) and, for model suggestions, the model version and score. Only senders that are suggested or added are ever stored.
- **Classifier model** (new, versioned file): the trained model, its version, its cut-off and its quality report. Not per reader. Kept in private storage, never in the repository.
- **Labelled senders** (existing research data, project files): the gold set of 301 dev senders with hand labels and the frozen dev/test split. Training input only; never shipped to readers.
- **Gmail sender match** (not stored): what the search shows for one sender: name, address, newest date, up to 3 subjects, and the reader's relationship to it. Exists only in the open search.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: On the 80 held-out test senders, the shipped decision (platform rule or model) suggests at least 95% of the real newsletters (at most 1 of 22 missed) and drops at least half of the non-newsletters the rules alone would suggest (at least 29 of 58).
- **SC-002**: In the first week after release on dev, the number of new senders waiting for review per reader falls by at least 40% compared with the week before, with no newsletter reported missing that the old rules would have suggested.
- **SC-003**: A reader who knows part of a missing newsletter's name or address can find and add it in under 30 seconds and at most 3 taps after typing.
- **SC-004**: 90% of Gmail searches show results or "no match" within 3 seconds.
- **SC-005**: After any number of searches, the database, browser storage and logs hold nothing about senders the reader did not add (checked by tests).
- **SC-006**: Scoring adds no more than 50 milliseconds per new sender on the worker and no more than 10% to a worker run's time, and the worker's memory stays within its current plan.
- **SC-007**: Two runs of the training command on the same labelled senders produce identical models and identical quality reports.

## Assumptions

- The model scores only senders that today's rules already flag, because the labelled senders came from that same group; mail the rules never flagged was never labelled, so the model cannot be trusted on it. Newsletters the rules miss are what the Add a newsletter search is for.
- The shipped model is the Dec 17 "text" variant (name and address character pieces, domain character pieces, words from subject, snippet and body, and a few shape counts; no mail headers, which added nothing). For v1 it is retrained on all 301 labelled senders, and its cut-off is chosen on held-out folds at 95% recall; the test-set numbers above are the expected quality.
- The worker scores one email at a time (a sender is suggested if any of its emails reaches the cut-off), which is how the "any email looks like a newsletter" idea from the experiments works without storing anything about senders below the cut-off.
- Gmail lookups use the reader's existing Gmail connection the same way the approval fetch does (spec 089): the app gets a short-lived read-only Google token from the server, holds it in memory only, and searches Gmail from the device. No new Gmail permission is asked for.
- Labelling more senders, sharper rules for brand mail and newer models (EmbeddingGemma rerun) are later work, not part of v1.
- The waiting-sender rows do not show why a sender was suggested; spec 092 left room for a reason line, and it can come later.
