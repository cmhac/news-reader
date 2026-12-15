# Feature Specification: Admin section in the app

**Feature Branch**: `078-admin-section`

**Created**: 2026-12-15

**Status**: Approved by Chris (Dec 14, 2026)

**UI impact**: significant

**Input**: User description: "Admin section inside the regular news reader app (issue 151), shown only to readers who are administrators, not a separate web app (Chris's decision, Notion comment Dec 14). It lets an administrator run the service from the app instead of the source-admin command-line tool: (1) Outlets: list every outlet with its Bluesky accounts and their health (last success, last item, consecutive failures, handle mismatch), add an outlet and an account (with the same proof check as the command-line tool), edit an outlet's details, pause/resume and remove outlets and accounts, check and fix handles. The server functions that pause, resume, remove and re-point accounts already exist and were kept by spec 071 when the per-outlet account controls were removed from Sources. (2) Users: list who has an account (email, joined, last sign-in, followed outlets count, Gmail connected or not) and grant or revoke admin. (3) Run details: recent ingest runs, per-account results, failures and pipeline errors. (4) Readers' outlet requests move from Sources into the admin section. Kinds design system; mockups first."

## Clarifications

### Session 2026-12-15

- Q: What should admins see about each user on Admin › Users? → A: Account facts only: email, joined, last sign-in, outlets followed, Gmail connected yes or no, and the administrator mark. Never newsletters, senders, reading history, Gmail contents or tokens (Chris).
- Q: Who can make someone an admin or take the role away? → A: Only the owner, the first administrator (Chris's account). In the app only the owner sees Make admin and Remove admin; other administrators see who is an admin but cannot change roles, and nobody can remove the owner's role (Chris).
- Q: Should admins be able to delete or suspend a user's account? → A: Yes, any administrator can suspend or delete accounts that are not administrators; nobody can suspend or delete another administrator or the owner, and nobody, the owner included, can change the owner's account or role (Chris, in his own words).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Manage outlets and their Bluesky accounts from the app (Priority: P1)

Chris opens the app on his computer or phone, goes to Admin, and sees every outlet in the catalogue with its Bluesky accounts. Each account shows at a glance whether it is healthy: when it last read successfully, when it last brought in a story, how many reads in a row have failed, and whether its handle no longer points at it. He can pause or resume an outlet or one account, fix an account whose handle moved, edit an outlet's name, homepage, domain and paywall flag, add a new outlet with its first account, add another account to an outlet, and remove an account or a whole outlet. Today all of this needs the command-line tool on his own computer.

**Why this priority**: Outlets are what the news feed is built from, and the controls that were taken out of Sources (spec 071) were removed on the promise of this admin section. It is the reason the feature exists.

**Independent Test**: Sign in as an administrator, open Admin, pause an account, resume it, add a test outlet with a real Bluesky handle, edit it, and remove it; check each change in the catalogue.

**Acceptance Scenarios**:

1. **Given** an administrator on Admin › Outlets, **When** the page loads, **Then** every outlet appears, active and paused, each with its accounts and their health, with outlets that need attention (failing account, moved handle, no active account) marked so they stand out.
2. **Given** an active account, **When** the administrator pauses it, **Then** it shows as paused straight away and the next ingest pass skips it; **When** they resume it, **Then** it is read again from the next pass.
3. **Given** an account whose handle now points elsewhere, **When** the administrator checks it, **Then** the app shows where the handle points now and offers to update the account to the handle that belongs to it, with the same proof rules as the command-line tool.
4. **Given** the administrator types a Bluesky handle into Add outlet, **When** the handle resolves, **Then** the app shows the account, its proof and its recent link-card activity (count and newest headlines), and pre-fills the outlet's name, domain and homepage for them to check; **When** the account has posted no link cards recently, **Then** the app warns that it would bring in no stories.
5. **Given** the administrator adds an outlet with a Bluesky handle, **When** the handle resolves and is proven (it sits on the outlet's own domain, or Bluesky marks it verified), **Then** the outlet and its account are created and appear in the list; **When** the handle has no proof, **Then** the app says so and asks the administrator to confirm before adding it as unverified.
6. **Given** the administrator removes an outlet, **When** they confirm by typing the outlet's name, **Then** the outlet, its accounts, its stories and their posts are deleted, as the command-line tool does, and the outlet disappears from every reader's Sources.
7. **Given** the administrator edits an outlet, **When** they save, **Then** the new name, homepage, domain or paywall flag shows in Admin and on readers' Sources; the outlet's short identifier (slug) cannot be changed.

---

### User Story 2 - See what the ingest runs did (Priority: P2)

Chris opens Admin › Runs and sees the recent ingest passes, newest first: when each started, how long it took, whether it finished, failed or is still running, how many posts it saw and how many stories it created or updated. Opening a pass shows each account's result in it, with the error for any account that failed. A separate list shows the pipeline errors the workers recorded (grouped by their fingerprint, with how often they happened, first and last seen, and their triage state), and opening one shows its message and stack trace.

**Why this priority**: When the feed looks stale, Chris needs to see why without opening Render logs or the database. It is read-only, so it is lower risk than outlet controls but just as useful day to day.

**Independent Test**: With recorded runs and errors in the database, open Admin › Runs, check the list against the records, open one pass and one error, and check their details.

**Acceptance Scenarios**:

1. **Given** recorded ingest passes, **When** the administrator opens Runs, **Then** the most recent passes of the last 7 days appear newest first, each with its service, start time, duration, status and counts, and a pass that failed or is still running is marked.
2. **Given** a pass, **When** the administrator opens it, **Then** each account's result in that pass appears with its outlet, status, posts seen, stories created and updated, and its error message when it failed.
3. **Given** recorded pipeline errors, **When** the administrator opens the errors list, **Then** each error shows its service, error type, where it happened, how many times, first and last seen and its triage state; opening one shows the full message and stack trace.
4. **Given** an account on Admin › Outlets, **When** the administrator opens its recent results, **Then** its last runs appear with the same detail.

---

### User Story 3 - See who uses the app and who is an administrator (Priority: P2)

Chris opens Admin › Users and sees everyone who has an account: their email, when they joined, when they last signed in, how many outlets they follow, whether Gmail is connected, and whether they are an administrator. As the owner (the first administrator), he can make another user an administrator or take the role away; other administrators can see the list but not change roles.

**Why this priority**: Once a small group uses the app (phase 4), Chris needs to see who is in and give a second person admin rights without editing the database by hand.

**Independent Test**: With a few test accounts, open Admin › Users, check the list, make one an administrator, sign in as them and see Admin appear, then take the role away and see it disappear.

**Acceptance Scenarios**:

1. **Given** an administrator on Admin › Users, **When** the page loads, **Then** every account appears with email, joined date, last sign-in, number of outlets followed, Gmail connected or not, and an administrator mark.
2. **Given** a user who is not an administrator, **When** the owner grants the role and confirms, **Then** that user sees Admin the next time the app checks (at most on their next app start).
3. **Given** another administrator, **When** the owner revokes the role and confirms, **Then** that user loses access to every admin screen and admin action straight away, even if their app still shows the section until it next checks.
4. **Given** an administrator who is not the owner, **When** they open Users, **Then** they see who is an administrator but no Make admin or Remove admin controls, and the server refuses a role change from them.
5. **Given** the owner, **When** anyone, the owner included, looks at the owner's row, **Then** it is marked Owner and has no controls; nobody can change the owner's role or suspend or delete the owner's account.
6. **Given** an account that is not an administrator, **When** any administrator suspends it and confirms, **Then** that user is signed out and cannot sign in or use the app, their data is kept, and the row shows Suspended with the date; **When** an administrator unsuspends it, **Then** the user can sign in again with everything as before.
7. **Given** an account that is not an administrator, **When** any administrator deletes it after typing its email to confirm, **Then** the account and everything that belongs to it (stored newsletters, senders, previews, Gmail connection, followed outlets, reading state, shared links, outlet requests) are deleted for good.
8. **Given** another administrator or the owner, **When** an administrator looks at their row, **Then** it has no Suspend or Delete controls, and the server refuses those actions on administrators whoever asks. To suspend or delete an administrator, the owner first removes their administrator role.

---

### User Story 4 - Answer readers' outlet requests in Admin (Priority: P3)

Readers ask for outlets from Sources. Today the administrator sees those requests in a section at the bottom of their own Sources page. They move to Admin › Requests, with the same actions as now, and Sources becomes the same for everyone.

**Why this priority**: It works today; moving it is tidying that keeps all running-the-service tasks in one place.

**Independent Test**: As a reader, request an outlet; as the administrator, see it under Admin › Requests and answer it; check Sources shows no requests section to anyone.

**Acceptance Scenarios**:

1. **Given** waiting outlet requests, **When** the administrator opens Admin › Requests, **Then** they see every waiting request, newest first, with the same details and answers as the old section.
2. **Given** the administrator on Sources, **When** the page loads, **Then** it looks exactly like a reader's Sources, with no requests section.
3. **Given** waiting requests, **When** the administrator sees the Admin entry in the navigation, **Then** it shows how many requests are waiting.

---

### User Story 5 - Readers never see or reach the admin section (Priority: P1)

Someone who is not an administrator uses the app exactly as before. There is no Admin entry in the navigation, an admin address typed or bookmarked sends them back to their feed, and every admin action is refused by the server whatever the app shows.

**Why this priority**: The admin section exposes other people's account details and controls that change what everyone reads. Keeping it to administrators is a hard requirement, not a nicety.

**Independent Test**: Sign in as an ordinary reader, check no Admin entry, open each admin address directly, and call each admin action directly; all are refused.

**Acceptance Scenarios**:

1. **Given** an ordinary reader, **When** the app loads, **Then** no Admin entry appears anywhere.
2. **Given** an ordinary reader, **When** they open an admin address directly, **Then** they land on their feed.
3. **Given** an ordinary reader or someone signed out, **When** any admin action or admin data is requested directly from the server, **Then** it is refused and nothing changes.

### Edge Cases

- An outlet with no accounts, or only paused accounts, is marked as not being read, so it does not look healthy by mistake.
- Adding an account whose Bluesky account is already attached to another outlet is refused and names that outlet.
- Adding an outlet whose short identifier or domain already exists is refused and points to the existing outlet.
- Bluesky cannot be reached while adding or checking a handle: the app says so and changes nothing.
- Two administrators change the same outlet at about the same time: the last change wins and both see the current state after a refresh; no change is half-applied.
- Removing an outlet that readers follow or hid: it leaves their lists with it; readers are not asked.
- A pass with hundreds of account results, or an error with a very long stack trace: lists stay readable on a phone, long text wraps or scrolls inside its own panel, never the page sideways.
- No runs in the last 7 days: the Runs page says nothing has run and when the last pass was, if ever.
- A user who never signed in again after joining shows their join time as last sign-in.
- Suspending a user who is reading right now: their next request is refused and the app takes them to the sign-in page with a message saying the account is suspended.
- Deleting a user whose outlet request is waiting: the request goes with the account.
- An administrator who needs to be suspended: the owner removes the role first; only then do Suspend and Delete appear.
- The demo app (sample data, no account) shows the admin section with sample data, so it can be recorded and reviewed.

## Requirements *(mandatory)*

### Functional Requirements

**Access**

- **FR-001**: The app MUST show an Admin entry in its navigation, on every platform, only to signed-in administrators.
- **FR-002**: The server MUST refuse every admin read and every admin action to anyone who is not an administrator at the moment of the request; the app hiding the section is never the only guard.
- **FR-003**: Opening an admin address without the administrator role MUST lead to the feed.
- **FR-004**: The system MUST mark exactly one administrator as the owner (the first administrator, Chris's account); the owner's administrator role MUST NOT be removable in the app, so there is always at least one administrator.

**Outlets**

- **FR-010**: Administrators MUST see every outlet, active or paused, with its name, domain, paywall flag, state, and its Bluesky accounts.
- **FR-011**: Each account MUST show its handle, state (active or paused), proof (on the outlet's domain, verified by Bluesky, or unverified), last successful read, last story, failures in a row, and whether its handle has stopped pointing at it and since when.
- **FR-012**: Outlets that need attention (an account failing three or more times in a row, a moved handle, or no active account) MUST be marked and MUST be easy to find, for example by listing them first or by a filter.
- **FR-013**: Administrators MUST be able to pause and resume an outlet and each account; a paused outlet's accounts are not read.
- **FR-014**: Administrators MUST be able to add an outlet (name, short identifier, homepage, domain, paywalled) together with its first Bluesky account, and add more accounts to an existing outlet.
- **FR-014a**: Adding an outlet MUST be easy enough that it is how new outlets get into the catalogue: the administrator starts from a Bluesky handle (a handle, @handle or profile link), the app looks it up and shows the account's name and picture, its proof, and its recent activity (how many of its recent posts carry a link card, which is what the news feed reads, with the newest few headlines and when they were posted), and fills in the outlet's name, domain and homepage from the account where it can, for the administrator to correct before adding. An account with no recent link cards is flagged, because it would bring in no stories.
- **FR-015**: Adding or re-pointing an account MUST look the handle up on Bluesky and apply the same proof rules as the command-line tool: a handle on the outlet's own domain or one Bluesky marks verified is proven; otherwise the administrator MUST confirm before it is saved as unverified.
- **FR-016**: Administrators MUST be able to check an account's handle on demand and, when it moved, update the account to its current handle.
- **FR-017**: Administrators MUST be able to edit an outlet's name, homepage, domain and paywall flag; the short identifier MUST NOT change.
- **FR-018**: Administrators MUST be able to remove an account, and remove an outlet after typing its name to confirm; removing an outlet deletes its accounts, stories and posts, as the command-line tool does.
- **FR-019**: Every change MUST show its result straight away and MUST report a failure in plain words without leaving a half-made change.

**Runs**

- **FR-020**: Administrators MUST see the ingest passes of the last 7 days, newest first, with service, start, duration, status, posts seen and stories written, and MUST be able to load older passes.
- **FR-021**: Opening a pass MUST show each account's result in it: outlet, account, status, posts seen, stories created and updated, posts recorded, skipped counts and error message.
- **FR-022**: Administrators MUST see the recorded pipeline errors, most recently seen first, with service, error type, where it happened, occurrences, first and last seen, triage state and any linked fix; opening one MUST show its message and stack trace.
- **FR-023**: The run and error views MUST be read-only in this feature.

**Users**

- **FR-030**: Administrators MUST see every account with email, joined date, last sign-in, number of outlets followed, whether Gmail is connected, and whether the user is an administrator.
- **FR-031**: The users view MUST NOT show any user's newsletters, senders, reading history, Gmail contents or tokens.
- **FR-032**: Only the owner MUST be able to grant and revoke the administrator role, each after a confirmation; the server MUST refuse role changes from anyone else, including other administrators.
- **FR-033**: Any administrator MUST be able to suspend and unsuspend an account that is not an administrator, each after a confirmation. A suspended user MUST lose access straight away (signed out, sign-in and every request refused with a plain message) while all their data is kept.
- **FR-034**: Any administrator MUST be able to delete an account that is not an administrator after typing its email to confirm; deleting removes the account and all of its data, as constitution VIII requires when a reader is deleted.
- **FR-035**: The server MUST refuse to suspend or delete an administrator or the owner, and MUST refuse any change to the owner's account or role from anyone, the owner included.

**Requests**

- **FR-040**: Readers' outlet requests MUST appear under Admin with the same details and answers as the current Sources section, and the Admin entry MUST show how many are waiting.
- **FR-041**: Sources MUST no longer show the requests section to anyone.

**Everywhere**

- **FR-050**: Every admin screen MUST work at phone and computer widths and in light, dark and e-ink modes, using the Kinds design system.
- **FR-051**: The demo app MUST include the admin section with sample data.

### Key Entities

- **Administrator**: a user who may see admin screens and use admin actions. Today a hand-added row. One administrator is the owner, who alone may grant or revoke the role.
- **Outlet (source)**: a news organisation in the shared catalogue: name, short identifier, homepage, domain, paywalled, active.
- **Outlet account**: one Bluesky account the news feed reads for an outlet, with its proof, state and reading health.
- **Ingest pass (worker run)**: one run of a worker: service, start and finish, status, counts, error summary.
- **Account result (account run)**: one account's outcome in one pass.
- **Pipeline error**: a worker error grouped by fingerprint, with occurrences, first and last seen, triage state and stack trace.
- **User**: an account in the app; the admin view shows only email, joined, last sign-in, outlets followed, Gmail connected, administrator or owner, and suspended since.
- **Suspension**: a non-administrator account an administrator has blocked from signing in, with when and by whom; removed when unsuspended.
- **Outlet request**: a reader's request for an outlet, answered by an administrator.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Every outlet and account task the command-line tool offers today, apart from bulk seed import and export, can be done from the app; Chris needs the command line for none of his day-to-day outlet work.
- **SC-002**: From opening the app, an administrator can find an outlet that needs attention and pause or fix it in under 1 minute.
- **SC-003**: An administrator can tell why the feed looks stale (last pass, its status, the failing accounts) in under 30 seconds without leaving the app.
- **SC-004**: 100% of admin reads and actions are refused for non-administrators, and role changes for everyone but the owner, in tests, both through the app and when called directly.
- **SC-005**: No reader-visible screen changes apart from the requests section leaving Sources.

## Assumptions

- **Placement**: an Admin entry in the app's existing navigation (sidebar on computers, the same menu on phones) with four tabs: Outlets, Runs, Users, Requests. It follows Chris's Notion comment of Dec 14 (a section in the regular app, not a separate web app).
- **Users data**: only the fields in FR-030 are shown; nothing a user reads or receives (Chris, clarify). Suspending and deleting non-administrator accounts is in scope (Chris, clarify).
- **Owner**: the owner is set once, when this feature ships, to the existing first administrator; changing the owner is out of scope and done by hand if ever needed.
- **Runs window**: the last 7 days are shown first, with older passes on request; the data is kept indefinitely (constitution VIII).
- **Seeding outlets**: Chris decided on Dec 14 (relayed by the coordinator) not to have agents seed more outlets; he will add them himself through this admin section. Adding an outlet is therefore a primary task, not an occasional one.
- **Seed file**: bulk seed import, export and verify stay command-line only; changes made in the app are not written back to the seed file. This matches how the catalogue already diverges from the seed through the command-line tool.
- **Pipeline error triage**: changing an error's triage state, or firing the error routine, is out of scope; the list is read-only.
- **Newsletter senders**: per-reader newsletter senders are each reader's own and are not part of the admin section.
- **Existing server functions**: the admin functions kept by spec 071 (list accounts, pause or resume an account, remove an account, update an account's handle) are reused; outlet editing, adding, removing, runs, errors, users and roles need new admin-only server functions, which change the data contract in this feature's own pull request.
- **Bluesky lookups**: handle lookups use Bluesky's public, signed-out lookups, as the command-line tool and the ingest worker do.
