# Feature Specification: New user onboarding

**Feature Branch**: `062-new-user-onboarding`

**Created**: 2026-12-12

**Status**: Draft

**UI impact**: significant

<!--
  UI impact: does this feature change what any screen shows?
  none: no. minor: yes, small (no new screen). significant: new screens or a visible redesign;
  mockups (Design artifacts) must be exported to specs/NNN-slug/design/ with a README.md and approved
  by Chris before any UI code is written. `pnpm gate spec-check` enforces this.
-->

**Input**: User description: "new-user-onboarding: Better onboarding for new readers (issue #115). New accounts start following NO news outlets (today every reader sees every catalogue outlet, spec 023 Q1, with an opt-out hide list from spec 024). After first sign-in, a short guided onboarding walks the reader through the app (feed, newsletters vs news, Sources), prompts them to connect Gmail and review the newsletter senders found there (approve or reject, using the existing senders review with email previews from specs 035/052), and lets them choose which news outlets show in their feed. Existing readers keep what they see today. Also covers a fast first Gmail scan at the moment Gmail is connected, so senders to review appear within seconds instead of waiting up to 10 minutes for the Render cron Gmail worker; the spike found it feasible with a metadata-only, newest-first, quota-paced first pass, with how and where it runs left to Chris."

## Background

Chris asked (Dec 12, [#115](https://github.com/cmhac/news-reader/issues/115)) for a better first experience: a new account should not be subscribed to any outlets, and a guided onboarding should walk the reader through the app, prompt them to review newsletters, and let them choose the sources in their feed. He also asked whether the app can scan the reader's Gmail right at first sign-in, so senders to review show up quickly instead of after the next background run, as long as nobody waits too long.

Today:

- Every reader sees every outlet in the catalogue (spec 023, Q1). The Sources page (spec 024) lets a reader hide an outlet, so the model is "everything, minus what you hide". A per-reader follow list exists in the data contract from spec 007 but has been unused since spec 023.
- Gmail is read by a background job that runs every 10 minutes. A new reader who connects Gmail sees no senders until that job reaches them, and then sees them in batches as the job works through about 150 emails per run, oldest first, over several runs.
- There is no onboarding. After sign-in the reader lands on the feed.

### Feasibility spike: scanning Gmail at first sign-in (Dec 12)

Measured on dev today, using the real Gmail job's logs and run records, plus Google's published Gmail quota:

| What | Measured or published | Source |
| --- | --- | --- |
| Wait until the job reaches a new reader | 0 to 10 minutes, plus 20 to 45 s of scheduler delay after each 10-minute mark | Render run events, 18:30 to 19:00 UTC |
| Starting the job by hand (cold start to first Gmail call) | about 15 s (run started 19:07:07, worker running 19:07:22, first Gmail call 19:07:23) | one manual run on dev, 19:07 UTC |
| One full-email fetch from Gmail | 220 to 250 ms | job request log, 19:07 UTC |
| Full email cost / short "headers and snippet" cost | 60 / 20 quota units per email | [Gmail quota page](https://developers.google.com/workspace/gmail/api/reference/quota) |
| Per-reader limit | 6,000 units a minute, so at most 100 full or 300 short fetches a minute | same |
| Today's first run for a real new reader (18:50 UTC) | 150 emails read, 31 senders found, 9,031 units, 44 s spent waiting for quota, 81 s for the whole run | job log and run record |
| That reader's second run | 150 more emails, 14 more senders; 30 days not yet finished after 3 runs | same |

What this means:

- Fetching whole emails cannot be fast: the quota alone caps it at 100 emails a minute, and a 30-day inbox is often 500 to 1,500 emails (Chris's own first backlog took about 10 runs).
- A first pass that fetches only each email's headers and preview text (sender, subject, list headers, snippet), newest first, can check about 280 emails in the first minute. With about 10 fetches in flight at once at the measured 220 to 250 ms each, that first batch takes an estimated 6 to 10 seconds. The first senders can appear within 2 to 3 seconds of the scan starting and keep filling in. This is an estimate from measured single-fetch times, not yet a timed run of the parallel scan; the plan must include a timed run on dev before the approach is final.
- Headers alone recognise most newsletters (platform domain, "newsletter" in the address, mailing-list header, "newsletter" in the name or subject). Only the last detection rule (words like "view in browser" in the body) needs the full email, so the regular job still runs afterwards and catches the rest and stores approved newsletters in full.
- Starting the existing job on demand adds about 15 s of start-up, and a manual start cancels any run already in progress ([Render cron docs](https://render.com/docs/cronjobs)), so with many sign-ups it would interrupt other readers' runs.

## Clarifications

### Session 2026-12-14 (answered by Chris while the spec was drafted)

- Q: Which onboarding layout? → A: Option A, step by step: full-screen steps after first sign-in (welcome and tour, choose outlets, connect Gmail, live newsletter review), with Back, Skip and a step marker on every screen.
- Q: Where does the fast first Gmail pass run? → A: In the reader's own app, right after Google's consent, using the short-lived Gmail access Google gives the app at that moment. The long-lived Google token stays where it is today, used only by the background job. The first pass runs only while the app is open; if the reader leaves mid-pass, the background job carries on as today.

### Session 2026-12-14 (clarify)

- Q: Should people who already have accounts see the new onboarding once? → A: Yes, once on their next sign-in after the change, starting from their current outlets and senders. Settings also gets a section to run onboarding again whenever they want.
- Q: How long should the in-app first Gmail pull keep going? → A: Up to 1 minute (about the newest 300 emails at Google's per-minute limit), then hand off; the background job checks the rest of the 30 days.
- Q: How should a new reader handle a long list of senders during onboarding? → A: Decide some, finish later: the reader decides as many as they like, and a Finish button leaves the rest waiting on the senders page with the usual banner. No "approve all".

## User Scenarios & Testing *(mandatory)*

### User Story 1 - New reader chooses their news outlets (Priority: P1)

A new reader signs in for the first time. Instead of a feed full of every outlet, the app welcomes them and shows the list of available news outlets, none selected. They pick the ones they want. Their feed then shows only those outlets' news.

**Why this priority**: It is the core change Chris asked for (no outlets by default) and the smallest slice that works without Gmail.

**Independent Test**: Sign in with a brand-new account, pick two outlets in onboarding, and check the feed shows news from only those two; check that no other outlet's news appears anywhere in the feed.

**Acceptance Scenarios**:

1. **Given** a brand-new account, **When** the reader finishes signing in, **Then** onboarding opens and no outlet is selected.
2. **Given** onboarding's outlet step, **When** the reader selects outlets and continues, **Then** the feed shows news only from the selected outlets.
3. **Given** a reader who selected no outlets, **When** they reach the feed, **Then** the feed explains that no outlets are chosen yet and links to Sources to choose some.
4. **Given** a reader who finished onboarding, **When** they open Sources, **Then** they can add or remove outlets at any time and the feed follows.

---

### User Story 2 - New reader reviews newsletters found in Gmail (Priority: P1)

During onboarding the reader is asked to connect Gmail. Right after they connect, the app starts finding newsletter senders in their recent mail and shows them for review as they are found, with the same approve and reject choices and recent-email previews as the senders page. The reader approves the ones they want; approved newsletters appear in their feed once the regular job stores them.

**Why this priority**: Newsletters are half of the app. Reviewing them during onboarding, while the reader is paying attention, is the moment Chris wants to use, and it is where waiting up to 10 minutes hurts most.

**Independent Test**: With a test Google account that has newsletters in the last 30 days, connect Gmail in onboarding and time how long until the first sender appears for review; approve one and check its newsletters reach the feed.

**Acceptance Scenarios**:

1. **Given** the Gmail step, **When** the reader connects Gmail, **Then** senders waiting for review start appearing on the same screen without the reader reloading, the first within the time in SC-002.
2. **Given** senders are still being found, **When** the reader looks at the step, **Then** they see that the app is still looking and roughly how far it has got (for example "Checked your last 2 weeks"), and can approve or reject the senders already shown.
3. **Given** the first pass has finished, **When** more senders exist in older mail, **Then** the regular background job keeps finding them and they appear on the senders page later, as today.
4. **Given** a reader who does not want to connect Gmail, **When** they skip the step, **Then** onboarding continues and they can connect Gmail later from Settings.
5. **Given** the first pass is running, **When** the reader leaves onboarding or closes the app, **Then** no sender already found is lost, the pass stops, and the regular job finishes the work within its normal 10 minutes.

---

### User Story 3 - New reader gets a short tour of the app (Priority: P2)

Onboarding briefly explains how the app works: news and newsletters share one feed, newest first; colors tell news from newsletters; Sources is where outlets and newsletter senders are managed. The tour is short and skippable.

**Why this priority**: Helps first-time readers, but the app works without it.

**Independent Test**: Run onboarding as a new reader, check each tour step appears once and Skip ends it; check it does not appear again on the next sign-in.

**Acceptance Scenarios**:

1. **Given** a new reader in onboarding, **When** they reach the tour, **Then** it explains the feed, the two item kinds and Sources in no more than 4 short steps.
2. **Given** any onboarding step, **When** the reader chooses Skip, **Then** they leave onboarding and land on the feed, and onboarding is marked finished.
3. **Given** a reader who finished or skipped onboarding, **When** they sign in again on any device, **Then** onboarding does not reappear.
4. **Given** a reader who skipped onboarding, **When** they open Settings, **Then** they can start the onboarding again.

---

### User Story 4 - Existing readers keep their feed (Priority: P1)

Readers who had an account before this change see exactly the outlets they saw before: every outlet they had not hidden. On their next sign-in they see onboarding once, with those outlets already chosen, so they can review their setup or skip it.

**Why this priority**: The change must not empty anyone's feed.

**Independent Test**: Before the change, note an existing reader's visible and hidden outlets; after it, check the same outlets show, onboarding opens once with them already chosen, and it does not open again after it is finished or skipped.

**Acceptance Scenarios**:

1. **Given** an existing reader with some outlets hidden, **When** the change ships, **Then** their feed shows the same outlets as before and the hidden ones stay out.
2. **Given** an existing reader, **When** they first open the app after the change, **Then** onboarding opens once, showing their current outlets as chosen and their current senders.
3. **Given** an existing reader who skipped or finished that onboarding, **When** they open the app again on any device, **Then** onboarding does not open.

---

### Edge Cases

- A reader signs in with an email code, not Google: the Gmail step offers to connect Gmail (which opens Google's consent), and can be skipped.
- A reader connects a Gmail account with no newsletters in the last 30 days: the step says none were found yet and that new ones will appear on the senders page.
- Google refuses or limits the first pass (quota, outage, revoked access): the step says it could not check now, the regular job tries again on its normal schedule, and onboarding can continue.
- A reader starts onboarding on a phone and later opens the app on a computer: onboarding progress and choices are kept per account, not per device, so the computer shows the same state.
- An outlet is added to the catalogue after a reader finished onboarding: it is not added to that reader's feed by itself; Sources shows it as available. [Assumption, see Assumptions.]
- The reader rejects a sender during the first pass while the same sender's other emails are still being checked: the rejection stands and nothing more from that sender is kept.
- Two devices of the same reader connect Gmail at the same moment: only one first pass runs.
- The reader is the admin (Chris): onboarding is the same; admin sections of Sources are unaffected.

## Requirements *(mandatory)*

### Functional Requirements

**Outlets: from "everything minus hidden" to "only what you chose"**

- **FR-001**: A new account MUST start with no news outlets in its feed.
- **FR-002**: A reader's feed MUST show news only from outlets the reader has chosen; a feed filtered to one outlet from Sources MAY still show that outlet's news, as today.
- **FR-003**: Sources MUST let the reader choose and unchoose any outlet at any time, replacing today's hide and show; the counts and "mark all read" on the feed MUST count only chosen outlets.
- **FR-004**: Existing readers MUST keep exactly the outlets they see today (every outlet not hidden) when the change ships; their old hidden list is no longer needed afterwards.
- **FR-005**: A reader with no chosen outlets and no approved newsletters MUST see a feed empty state that says so and links to Sources.

**Onboarding**

- **FR-006**: Onboarding MUST open automatically after a new account's first sign-in, on any platform (web, phone apps, desktop app). Accounts that existed before this change MUST see it once, the next time they open the app after the change ships, starting from their current outlets and senders.
- **FR-007**: Onboarding MUST be a short series of full-screen steps (mockup option A), in this order: a welcome and short tour, choosing outlets, connecting Gmail, and reviewing the newsletter senders found. Every step shows Back (except the first), Skip and which step of how many it is.
- **FR-008**: Every step MUST be skippable, and the reader MUST be able to go back to an earlier step.
- **FR-009**: Finishing or skipping onboarding MUST be remembered per account, so it does not reappear on any device.
- **FR-010**: Settings MUST have its own section for running onboarding again, available to every reader at any time; running it again MUST show the reader's current choices, not reset them.
- **FR-011**: Newsletter review in onboarding MUST use the same choices and recent-email previews as the senders page (specs 035, 052, 055), so a decision made in either place shows in both. The reader MAY decide only some senders; a Finish button ends the step and leaves the rest waiting on the senders page with the usual banner. There is no "approve all".

**Fast first Gmail scan**

- **FR-012**: When a reader connects Gmail for the first time (or again after disconnecting it, which deletes their senders), the app MUST start a first pass over their recent mail right away, without waiting for the regular background job.
- **FR-013**: The first pass MUST check newest mail first, read only each email's headers and preview text, and stay within Google's per-reader quota.
- **FR-014**: Senders found by the first pass MUST appear for review while the pass is still running, each with up to 5 recent-email previews, following the same storage rules as today: text-only previews of senders waiting for review, deleted on any decision (constitution VIII, spec 052).
- **FR-015**: The first pass MUST NOT store any newsletter body, image or any email that is not a newsletter candidate; storing approved newsletters stays the regular job's work.
- **FR-016**: The first pass MUST stop after 1 minute or at the end of the look-back window (30 days, the same as the regular job), whichever comes first, and the regular job MUST then continue as today without finding the same senders twice.
- **FR-017**: The first pass MUST run at most once at a time per reader and MUST NOT slow down or interrupt the regular job's work for other readers.
- **FR-018**: The first pass MUST run in the reader's own app, right after Google's consent, using only the short-lived Gmail access Google returns to the app at that moment. The long-lived Google token MUST stay where it is today, never reaching the app again. Senders the first pass finds MUST be saved through the database in a way that can only add waiting senders and their previews to that reader's own account.
- **FR-019**: The onboarding Gmail step MUST show progress in plain words (for example "Checked your last 2 weeks, 12 senders so far") and say when the first pass is done.

**General**

- **FR-020**: All new screens MUST work in light, dark and e-ink modes, at phone and computer widths, and pass the layout and accessibility checks (constitution VII).

### Key Entities

- **Chosen outlet**: a reader's choice to see one outlet's news in their feed. One per reader and outlet. Replaces the hidden-outlet list.
- **Onboarding state**: per account, whether onboarding is not started, in progress (and at which step), finished or skipped, and when.
- **First Gmail pass**: per reader, whether a first pass ran, when it started and finished, how far back it got and how many senders it found, so it runs once and the regular job knows where things stand.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A brand-new account sees news from zero outlets until the reader chooses some (checked on every platform).
- **SC-002**: For a Gmail account with newsletters in the last week, the first sender to review appears within 10 seconds of the reader finishing Google's consent, and the first pass covers at least the most recent 250 emails within 30 seconds.
- **SC-003**: A new reader can finish onboarding (tour, pick outlets, connect Gmail, decide on the first senders) in under 3 minutes.
- **SC-004**: After the change, 100% of existing readers see the same set of outlets they saw before it.
- **SC-005**: Every existing reader sees onboarding exactly once after the change; onboarding never appears again on any device once finished or skipped, unless started from Settings.

## Assumptions

- The outlet catalogue stays small and preset (5 outlets on dev today); Chris still adds outlets with the admin tool only (spec 024). Onboarding lists all of them; no search or suggestions are needed yet.
- Outlets added to the catalogue later are not chosen for anyone automatically; readers add them from Sources.
- "New account" means an account created after this change ships. Existing accounts start as "not started" and see onboarding once, like new accounts, but with their current outlets already chosen.
- The first pass uses the same 30-day look-back and the same newsletter detection rules as the regular job, minus the body rule, which needs the whole email.
- Google's per-reader quota (6,000 units a minute) and per-email cost (20 units for headers and preview) stay as published on Dec 12, 2026.
- The regular Gmail job keeps running every 10 minutes and stays the only place approved newsletters are stored.
- Gmail labels and read sync (spec 040) are unchanged; the first pass never writes to Gmail.
