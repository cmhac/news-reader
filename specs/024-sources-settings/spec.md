# Feature Specification: Sources and settings

**Feature Branch**: `024-sources-settings`

**Created**: 2026-12-10

**Status**: Approved by the coordinator, Dec 10, 2026 (UI-phase mandate from Chris, Dec 9)

**UI impact**: significant

<!--
  UI impact: does this feature change what any screen shows?
  none: no. minor: yes, small (no new screen). significant: new screens or a visible redesign;
  mockups (Design artifacts) must be exported to specs/NNN-slug/design/ with a README.md and approved
  by Chris before any UI code is written. `pnpm gate spec-check` enforces this.
-->

**Input**: User description: "Sources and settings screens for the news reader client (UI step 3). (1) Sources screen: manage the Bluesky outlet accounts the news ingest reads (the source_accounts table that Chris today edits by hand or with the local source-admin CLI): see each outlet with its Bluesky account(s), handle, whether it is active, and its reading health (last success, failures, handle mismatch); add an outlet account by Bluesky handle (resolved and verified like the source-admin tool does), pause/resume (active flag) and remove an account; keep the existing per-source unread counts and "open the filtered feed" behaviour. Only an administrator (Chris) may change the shared catalogue; other readers see the list read-only. (2) Display mode setting: light, dark, e-ink (and following the system), saved per reader and applied across the app. (3) Account settings: signed-in identity, sign out, and other account basics. Bluesky user follows are deferred; no new data ingest. Gmail connect/disconnect on Settings is owned by the parallel newsletter screens feature and stays as it is. Uses the Kinds design system in packages/ui (cobalt accent, never orange/coral, dark is true black, e-ink pure black and white)."

## Background

This is step 3 of the UI phase (Chris, Dec 9, 2026, 10:03 PM ET). Step 1 (spec 023, client feed, merged Dec 10) left two placeholder tabs: Sources, a read-only list of outlets and newsletter senders with unread counts, where choosing one opens the filtered feed; and Settings, with sign-out and the Gmail controls. Step 2 (newsletter screens, built in parallel) owns everything about newsletter senders and the Gmail controls.

The news feed is built from outlets' official Bluesky accounts (spec 018). Each outlet (a catalogue source) has one or more Bluesky accounts; the ingest reads every active account every 10 minutes. Today Chris adds, pauses and removes accounts with a command-line tool on his own computer (spec 011, updated by spec 018) or by editing the table by hand. That tool checks a handle with Bluesky before storing it and records the proof that the account is the outlet's own: the handle is on the outlet's web domain, or Bluesky shows a verification for it. Without proof it asks before storing the account as unverified.

Decisions already made that this feature follows:

1. Bluesky follows of the reader's own account are deferred, and this feature adds no new kind of ingest (Chris, Dec 9).
2. The catalogue of outlets is shared by every reader. Changing it is an administrator's job, not every reader's.
3. Stored items are never deleted by a retention rule (constitution VIII). Removing an account stops reading it; what it already brought in stays.
4. Light, dark and e-ink modes follow the Kinds design system (spec 008): cobalt accent, never orange, true black dark mode, pure black and white e-ink. The reader's chosen mode already has a place in the data contract (reader settings, "system", "light", "dark" or "eink"), but nothing reads or writes it yet.
5. Spec 023 promised that choosing or hiding sources comes with this screen (spec 023 FR-003).

## Clarifications

### Session 2026-12-10

Answered by the coordinator, who owns Spec Kit decisions for UI-phase specs (Chris, Dec 9, 2026, 10:03 PM ET). The coordinator also accepted the spec's other defaults: Chris is the only administrator, set by hand and enforced by the server; removing an account keeps its items; no outlet deletion, outlet editing or reader account deletion; the Gmail block on Settings stays the newsletter screens feature's.

- Q: Does this feature include each reader hiding and showing outlets in their own feed (spec 023 FR-003)? → A: Yes. A per-outlet toggle on Sources; outlets are shown by default, new outlets are shown, and hiding is applied by the server to the feed and unread counts (FR-003, FR-004).
- Q: When the administrator adds a handle whose outlet is not in the catalogue, can the outlet be created in the same step? → A: Yes. A name, domain, homepage and paywall form; the outlet and the account are stored together or not at all (FR-009).
- Q: Where does account management sit for the administrator? → A: Inline on Sources: each outlet expands to show its accounts with health and Pause, Resume and Remove, with "Add account" at the top of the screen. Non-administrators see the plain list (FR-006, FR-021).
- Q: Is the display mode saved to the reader's account or only on the device? → A: Saved to the account, and cached on the device so the app starts in the right mode (FR-015).
- Q: When an account's handle changed (the ingest stops reading it), does the app offer the command-line tool's fix? → A: Yes. A "Check handle" action: if the account now uses a new handle with proof, store it and resume reading; if the old handle resolves to the account again, clear the problem; otherwise say to remove it or add the right account (FR-022).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Administrator adds an outlet's Bluesky account (Priority: P1)

Chris finds a new outlet on Bluesky he wants in the feed. On the Sources screen he chooses "Add account", types the handle, and the app checks it with Bluesky. It shows the account's name and avatar, which outlet it will belong to (an existing outlet, or a new outlet whose name and web domain he confirms), and the proof found ("handle is on the outlet's domain", "verified by Bluesky", or "no proof"). He confirms, and the account appears in the list as active. The next ingest pass reads it.

**Why this priority**: This is the reason for the feature: today adding an account needs a laptop and a terminal.

**Independent Test**: Signed in as the administrator, add a handle on its outlet's domain; the account appears under its outlet as active with proof "handle on domain", and the catalogue holds the new account.

**Acceptance Scenarios**:

1. **Given** the administrator on Sources, **When** they add a handle whose domain matches an existing outlet, **Then** the app shows the account, the matched outlet and the proof, and after confirming lists the account as active under that outlet.
2. **Given** a handle with no proof, **When** the administrator adds it, **Then** the app says no proof was found and asks again before storing it as unverified; cancelling stores nothing.
3. **Given** a handle that does not exist on Bluesky or is already listed, **When** the administrator adds it, **Then** the app says so in plain words and stores nothing.
4. **Given** a handle for an outlet not yet in the catalogue, **When** the administrator adds it, **Then** the app asks for the outlet's name, web domain and whether it has a paywall (prefilled from the account where it can), and creates the outlet and the account together, or neither.

---

### User Story 2 - Administrator checks and fixes reading health (Priority: P1)

Chris opens Sources and sees each outlet with its accounts. Each account shows its handle, whether it is active or paused, when it was last read successfully, when it last brought in an item, and a problem line when something is wrong (repeated failures, or the handle now points at a different account). He pauses an account that posts junk, resumes it later, or removes an account the outlet abandoned.

**Why this priority**: Without health on screen, a broken account is found only by noticing that an outlet went quiet.

**Independent Test**: With one healthy, one failing and one paused account in the catalogue, Sources shows each state correctly; pausing and resuming change the active flag; removing deletes the account and keeps its items.

**Acceptance Scenarios**:

1. **Given** an account with three or more consecutive failures, **When** the administrator opens Sources, **Then** the account shows a problem line with the failure count and the time of the last success.
2. **Given** an account whose handle no longer resolves to the stored account, **When** the administrator opens Sources, **Then** the account shows "handle changed" with when it was noticed and a "Check handle" action that stores a new handle with proof and resumes reading.
3. **Given** an active account, **When** the administrator pauses it, **Then** it shows as paused and the ingest skips it from its next pass; resuming reverses this.
4. **Given** an account, **When** the administrator removes it and confirms, **Then** it disappears from the list, the ingest no longer reads it, and the items it brought in stay in every reader's feed.

---

### User Story 3 - Reader chooses a display mode (Priority: P2)

A reader opens Settings and picks a display mode: follow the device, light, dark or e-ink. The whole app changes at once, and the choice follows the reader to their other devices and browsers after sign-in.

**Why this priority**: The three modes exist in the design system but a reader can reach dark mode only through the device setting and e-ink not at all.

**Independent Test**: Choose e-ink in Settings; every screen shows the e-ink style at once; sign in on a second browser and it starts in e-ink.

**Acceptance Scenarios**:

1. **Given** a reader on Settings, **When** they choose dark, **Then** every screen shows dark mode at once, whatever the device setting.
2. **Given** a reader who chose "follow the device", **When** the device switches between light and dark, **Then** the app follows.
3. **Given** a reader who chose e-ink, **When** they open the app on another browser and sign in, **Then** it shows e-ink without a flash of another mode after the first load on that browser.
4. **Given** the save fails, **When** the reader picks a mode, **Then** the mode still applies on this device and a short message says it could not be saved to the account.

---

### User Story 4 - Reader sees account details and signs out (Priority: P2)

A reader opens Settings and sees who they are signed in as, how they signed in (Google or email link) and since when, and can sign out. The Gmail section stays as the newsletter screens feature leaves it.

**Why this priority**: These controls exist today; this story restyles and completes them in the new Settings layout.

**Independent Test**: Signed in with an email link, Settings shows the email address, "email link" and the sign-out button; signing out returns to the sign-in page.

**Acceptance Scenarios**:

1. **Given** a signed-in reader, **When** they open Settings, **Then** they see their email address and sign-in method.
2. **Given** a signed-in reader, **When** they sign out, **Then** they return to the sign-in page and the next visit asks them to sign in.

---

### User Story 5 - Reader hides outlets from their feed (Priority: P3)

A reader who does not want an outlet in their feed turns it off on Sources. Its items leave their feed and unread counts; turning it on again brings them back. Other readers are not affected.

**Why this priority**: Spec 023 promised it with this screen, but the feed is usable without it.

**Independent Test**: Turn off one outlet; the feed and the unread total no longer include its items; turn it back on and they return.

**Acceptance Scenarios**:

1. **Given** every outlet shown in the feed, **When** a reader turns one off, **Then** its items disappear from that reader's feed and counts, and the outlet stays listed on Sources marked as hidden.
2. **Given** a hidden outlet, **When** the reader turns it on, **Then** its items return, including ones that arrived while it was hidden.
3. **Given** a reader who has hidden nothing, **When** a new outlet joins the catalogue, **Then** it shows in their feed without any action.

---

### User Story 6 - Readers who are not administrators see Sources read-only (Priority: P2)

A reader who is not an administrator sees the outlets, their unread counts and the open-the-filtered-feed behaviour, and the show/hide choice of story 5, but no account controls and no account health.

**Why this priority**: The catalogue is shared; only the administrator may change it.

**Independent Test**: Signed in as a non-administrator, Sources shows no Add, Pause, Resume or Remove controls, and a direct attempt to change an account is refused by the server.

**Acceptance Scenarios**:

1. **Given** a non-administrator, **When** they open Sources, **Then** they see outlets and counts, and no account management.
2. **Given** a non-administrator, **When** they try to change the catalogue by any route, **Then** the server refuses and nothing changes.

### Edge Cases

- Bluesky does not answer while checking a handle: the app says Bluesky could not be reached, stores nothing, and the administrator can try again.
- A handle is typed with a leading "@", capitals, spaces or a full profile link: the app normalizes it the same way the command-line tool does.
- Two administrators (or two tabs) add the same account at once: one succeeds, the other is told it is already listed.
- The administrator removes the last account of an outlet: the outlet stays in the catalogue with its items and shows "no accounts"; the app does not delete outlets in this feature.
- An outlet whose accounts are all paused: it shows as paused, and its old items stay in the feed.
- An account was never read yet: health shows "not read yet" instead of a time.
- The display mode stored for the account differs from the one cached on this device: the account's choice wins once loaded.
- A reader hides every outlet: the feed shows newsletters only, or the empty state with a hint pointing to Sources.
- The filtered feed is opened for a hidden outlet: it shows that outlet's items anyway, with a note that the outlet is hidden from the main feed.

## Requirements *(mandatory)*

### Functional Requirements

**Sources: everyone**

- **FR-001**: Sources MUST list every catalogue outlet in name order with its unread count, and choosing an outlet MUST open the feed filtered to it, as today (spec 023 FR-030).
- **FR-002**: The newsletter senders part of Sources MUST stay as the newsletter screens feature leaves it; this feature does not change it.
- **FR-003**: Each reader MUST be able to hide an outlet from their own feed and show it again (story 5). Hiding MUST affect only that reader's feed and counts, and outlets MUST be shown by default, including outlets added later.
- **FR-004**: The server MUST keep hidden outlets out of the reader's feed and unread counts, except in the feed filtered to that outlet.

**Sources: administrator**

- **FR-005**: The system MUST know which signed-in readers are administrators. Chris is the only administrator; making someone an administrator is done by hand outside the app.
- **FR-006**: For administrators, each outlet on Sources MUST show its Bluesky accounts: handle, active or paused, proof (on the outlet's domain, verified by Bluesky, or unverified), last successful read, last item brought in, and a problem line for repeated failures (consecutive failures with the last success time) or a handle change (with when it was noticed).
- **FR-007**: Administrators MUST be able to add an account by handle. The system MUST check the handle with Bluesky, find the account's identity, decide the proof by the same rules as the command-line tool, refuse an account already listed, and show the result before storing anything.
- **FR-008**: When the handle has no proof, the system MUST say so and require a second confirmation before storing it as unverified.
- **FR-009**: When the account belongs to an outlet not yet in the catalogue, the administrator MUST be able to create the outlet in the same step (name, web domain, homepage, paywall yes or no), and the outlet and the account MUST be stored together or not at all.
- **FR-010**: Administrators MUST be able to pause and resume an account, and remove an account after a confirmation that says its items stay. Removing MUST keep every item it brought in.
- **FR-011**: The server MUST refuse every catalogue change from a reader who is not an administrator, whatever the client does.
- **FR-012**: The app MUST write only the account and outlet details the command-line tool owns (identity, handle, active, proof, check time); reading health stays the ingest's to write.
- **FR-021**: Account management MUST sit inline on Sources: for administrators each outlet expands to its accounts (health, Pause, Resume, Remove, and Check handle where a handle changed), with "Add account" at the top of the screen. Non-administrators see the plain outlet list with show/hide toggles.
- **FR-022**: For an account whose handle changed, administrators MUST be able to run "Check handle": if the account now uses a new handle with proof, the new handle is stored and reading resumes; if the old handle resolves to the account again, the problem is cleared and reading resumes; otherwise the app says to remove it or add the right account, and nothing changes.
- **FR-013**: Checking a handle MUST contact only Bluesky's public directory, never a publisher's site.

**Settings**

- **FR-014**: Settings MUST offer the display modes "Follow device", "Light", "Dark" and "E-ink", show the current one, and apply a change to every screen at once.
- **FR-015**: The chosen mode MUST be saved to the reader's account and applied on every device they sign in on, and MUST also be remembered on the device so the app starts in that mode before the account is loaded.
- **FR-016**: If saving the mode fails, the mode MUST still apply on this device and the app MUST say it was not saved.
- **FR-017**: Settings MUST show the signed-in email address, the sign-in method (Google or email link) and sign-out.
- **FR-018**: The Gmail section of Settings MUST keep the behaviour the newsletter screens feature gives it; this feature only places it in the new Settings layout.

**All screens**

- **FR-019**: Sources and Settings MUST follow the Kinds design system in light, dark and e-ink at phone and desktop widths, pass the layout and accessibility checks, and every control MUST be reachable and usable by keyboard and screen reader.
- **FR-020**: Every action that changes something MUST show progress, then success or a plain-words error, and MUST never leave the list showing a state the server does not hold.

### Key Entities

- **Outlet (source)**: a news organisation in the shared catalogue: name, web domain, homepage, paywall flag, active flag.
- **Outlet account (source account)**: one Bluesky account read for an outlet: stable account identity, handle, active flag, proof, check time, and reading health written by the ingest (last success, last item, consecutive failures, handle change time).
- **Administrator**: a reader allowed to change the catalogue. Set by hand outside the app.
- **Reader settings**: one row per reader holding the chosen display mode (exists in the contract).
- **Reader's hidden outlets**: the outlets a reader has turned off in their own feed.

### Contract changes

Named here so they are approved with the spec (details in `data-model.md`):

- New table `admins` (reader id): who may change the catalogue. Filled by hand.
- New table `reader_hidden_sources` (reader id, outlet id): the outlets a reader hid.
- The feed entry gains a required `hidden` flag (major contract version), and the unread counts say which outlets are hidden; "Mark all read" on the whole feed skips hidden outlets.
- New administrator-only database functions to list accounts with health, add an account (and a new outlet), pause or resume, remove, and store a checked handle.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: The administrator can add an account for an existing outlet from the phone in under one minute, without a computer.
- **SC-002**: An account with a problem (3 or more consecutive failures or a changed handle) is visible on Sources within one ingest pass, without opening logs.
- **SC-003**: A display mode change takes effect on every screen in under half a second and is the starting mode on a second signed-in browser.
- **SC-004**: 100% of catalogue changes attempted by non-administrators are refused by the server (tested directly against the server, not only the client).
- **SC-005**: Hiding an outlet removes its items from that reader's feed and counts at the next refresh, and from no other reader's.
- **SC-006**: Sources and Settings pass the layout check with zero errors and the accessibility check with zero violations in all three modes at phone and desktop widths.

## Assumptions

- The ingest already skips paused accounts (spec 018); no ingest change is needed.
- Bluesky's public directory (the same one the command-line tool and the ingest use) can be asked from the server side of the app; the plan decides where the check runs.
- Making a reader an administrator by hand is acceptable for v0, since Chris is the only one.
- The command-line tool stays and keeps working; the app is a second way to make the same changes with the same rules.
- Deleting an outlet, editing an outlet's name or domain after creation, and deleting the reader's own account are out of scope.
- Bluesky follows of the reader's own account, and any new ingest, are out of scope.
- Newsletter sender management and the Gmail controls belong to the newsletter screens feature (UI step 2).
