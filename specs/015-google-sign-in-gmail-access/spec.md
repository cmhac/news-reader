# Feature Specification: Google sign-in with Gmail access

**Feature Branch**: `015-google-sign-in-gmail-access`

**Created**: 2026-12-09

**Status**: Draft

**UI impact**: minor

**Input**: User description: "Google sign-in with Gmail access and magic-link sign-in. Readers sign in with Google; the same consent asks for read-only Gmail access, with offline access and forced consent so Google returns a refresh token. The sign-in saves the refresh token encrypted and records the reader's Gmail account. Magic-link sign-in by email is the second way in; those readers connect Gmail later in a separate step that stores the token the same way. Includes the manual Google Cloud and Supabase auth setup for the dev environment. Disconnecting Gmail deletes the stored token. For today's goal (one real ingest run on Chris's own Gmail) a bare, unstyled sign-in and connect page is enough. Native sign-in is out of scope. The Gmail ingest worker is a separate feature; this one only guarantees that a worker can read a reader's token and turn it into short-lived access."

## Clarifications

### Session 2026-12-09

- Q: Where does the bare connect page run today? → A: On the dev Vercel deployment (Chris, Dec 9), not only on localhost. Localhost may also be registered for development.
- Q: How is a revoked Gmail connection marked? → A: A nullable "needs reconnect since" time on the Gmail account record, added by the data contract change for ingest (spec 013), not by this feature. The worker sets it; reconnecting clears it.
- Q: Where do the homepage and privacy policy live? → A: Two static pages inside the client app (a plain homepage and `/privacy`), so nothing else is hosted.
- Q: May a reader connect Gmail with a Google account whose address differs from their sign-in email? → A: Yes; the page shows which inbox is read.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Sign in with Google and grant Gmail access in one step (Priority: P1)

A reader opens the app, chooses "Sign in with Google" and sees one consent screen that covers both the account and read-only access to their Gmail. After approving, they are signed in, and the app has stored what a background worker needs to read their Gmail later without them present.

**Why this priority**: This is what today's goal needs: Chris signs in once on the dev app and the ingest run can read his newsletters. Nothing in the newsletter pipeline works without a stored Gmail credential.

**Independent Test**: With a test Google account, sign in on the dev web app, approve consent, then confirm as that reader that a Gmail account record exists with the reader's address, and, using the worker-side access, that the stored credential can be exchanged for a working short-lived Gmail access credential.

**Acceptance Scenarios**:

1. **Given** a signed-out visitor, **When** they choose Google sign-in and approve the consent screen, **Then** they land back in the app signed in, and a Gmail account record with their Gmail address and connection time exists for them alone.
2. **Given** the visitor approved consent, **When** a worker later asks for that reader's stored credential, **Then** it receives a long-lived Gmail credential that it can exchange for short-lived access, and the reader's own session can never read the credential back.
3. **Given** a reader who already signed in before, **When** they sign in with Google again, **Then** their stored credential is replaced by the new one, with no duplicate records and the old secret removed.
4. **Given** the reader declines the Gmail permission on the consent screen, **When** they return to the app, **Then** they are told Gmail was not connected, no credential is stored, and they can try again.

---

### User Story 2 - Sign in with an email link (Priority: P2)

A reader who does not want to use Google types their email address and receives a one-time sign-in link from the app's own sending address. Opening it signs them in. They have no Gmail connection until they choose to connect it.

**Why this priority**: It is the second way in promised in the plan, but today's goal does not depend on it.

**Independent Test**: Request a link for a test address, open it, and confirm the reader is signed in with no Gmail account record or stored credential.

**Acceptance Scenarios**:

1. **Given** a signed-out visitor, **When** they enter their email and ask for a link, **Then** an email arrives from the app's sending domain within one minute and the page says to check email.
2. **Given** that email, **When** the visitor opens the link in the same browser, **Then** they are signed in and have no Gmail connection.
3. **Given** an expired or already used link, **When** it is opened, **Then** the visitor sees a plain message that the link is no longer valid and can ask for a new one.

---

### User Story 3 - Connect Gmail later, and disconnect it (Priority: P2)

A reader signed in by email link (or one who disconnected earlier) can connect Gmail from a separate step that asks only for read-only Gmail access, and stores the credential exactly as in story 1. A connected reader can disconnect, which deletes the stored credential and the Gmail account record.

**Why this priority**: Required by the plan so magic-link readers are not stuck, and by the constitution's disconnect promise. The designed screens for it come later with the newsletter screens; this feature supplies the behavior and a bare control.

**Independent Test**: Sign in by email link, connect Gmail, confirm the record and credential exist; disconnect, confirm both are gone.

**Acceptance Scenarios**:

1. **Given** a reader signed in by email link, **When** they choose "Connect Gmail" and approve, **Then** a Gmail account record and stored credential exist for them, and they remain signed in as the same reader.
2. **Given** a connected reader, **When** they choose "Disconnect Gmail", **Then** the stored credential and the Gmail account record are deleted at once and a worker finds nothing to read.
3. **Given** the connect step is approved with a Google account whose address differs from the reader's sign-in email, **When** it completes, **Then** the connection is recorded under the reader with the Google address shown, so the reader knows which inbox is read.

---

### User Story 4 - Chris can set up Google and Supabase once (Priority: P1)

Chris follows a short written runbook to create the Google Cloud project, consent screen, web OAuth client, homepage and privacy policy page, and to turn on the Google provider, redirect addresses and Resend email sending in the dev Supabase project. When done, stories 1 to 3 work on the dev app.

**Why this priority**: The code cannot be exercised without these accounts, and the steps need Chris's own logins, so they must be explicit, ordered and checkable.

**Independent Test**: A person who has not seen the project follows the runbook and reaches a working sign-in on the dev app; each step has a visible way to confirm it worked.

**Acceptance Scenarios**:

1. **Given** the runbook, **When** Chris follows it, **Then** every secret is entered only in the Google, Supabase, Resend or hosting settings pages, never in the repository.
2. **Given** the runbook's final check, **When** it is run, **Then** it reports each of Google provider, redirect addresses, email sending and token storage as ready or says which is missing.

---

### Edge Cases

- Google returns no long-lived credential (the reader had already granted access and consent was not forced): the sign-in must be treated as failed for Gmail purposes and the reader asked to retry, never recorded as connected.
- The reader revokes access in their Google account settings later: the worker's exchange fails with a revoked error and the reader's Gmail account is flagged as needing reconnection (the "needs reconnect since" time; connecting again clears it). (Detecting it belongs to the ingest feature; this feature defines the flag it reads.)
- Sign-in completes but saving the credential fails: the reader is told Gmail is not connected; no half-written record remains.
- The unverified app warning: Google shows readers an "unverified app" screen and caps the app at 100 users; the runbook states this, and the reader-facing page explains what the warning means.
- A reader signs in with Google using an address that already has an email-link account: they become one reader, not two.
- Two sign-ins at once from different devices: the last completed one wins, with one stored credential.
- The dev Vercel deployment sits behind Vercel's login protection: Chris must be signed in to Vercel in the same browser, and the redirect addresses registered with Google and Supabase must be the dev deployment's stable production address, never a per-commit preview address.
- Credentials never appear in logs, error messages, URLs the app keeps, browser storage beyond Supabase's own session handling, or test output.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Readers MUST be able to sign in with Google, with one consent that covers the account and read-only Gmail access, requested in a way that makes Google return a long-lived credential every time.
- **FR-002**: After Google sign-in, the system MUST store the reader's long-lived Gmail credential encrypted, readable only by the server-side worker access, and MUST create or update that reader's Gmail account record with their Gmail address and connection time.
- **FR-003**: The system MUST NOT store the credential anywhere except encrypted secret storage, and MUST NOT return it to the reader's own session, log it, or include it in any error, URL or fixture.
- **FR-004**: Readers MUST be able to sign in with an email link sent from the app's own sending domain, with no Gmail connection created by that sign-in.
- **FR-005**: A signed-in reader without a Gmail connection MUST be able to connect Gmail through a separate step that asks only for read-only Gmail access and stores the credential as in FR-002.
- **FR-006**: A connected reader MUST be able to disconnect Gmail; disconnecting MUST delete the stored credential and the Gmail account record immediately, along with that reader's stored newsletter data (as the constitution requires), and the page MUST say so before confirming.
- **FR-007**: A worker with server-side access MUST be able to fetch a reader's stored credential and exchange it for a short-lived Gmail access credential, and MUST get a clear "revoked or expired" result when Google refuses the exchange. This feature provides that exchange as a reusable piece of the shared worker code, tested with a faked Google.
- **FR-008**: When Google refuses the exchange as revoked, the reader's Gmail account MUST be flagged as needing reconnection and the reader MUST be able to reconnect through FR-005.
- **FR-009**: A reader declining Gmail permission, or Google omitting the long-lived credential, MUST leave the reader signed in (where sign-in itself succeeded), store nothing, and tell the reader Gmail is not connected.
- **FR-010**: Signing in again MUST replace the earlier stored credential and remove the old secret; there is never more than one credential per reader.
- **FR-011**: A reader MUST only ever see and change their own Gmail account record; another reader's record and credentials are unreachable.
- **FR-012**: The client MUST provide, on the dev Vercel deployment, a bare, unstyled page with "Sign in with Google", "Email me a link", "Connect Gmail", "Disconnect Gmail" and "Sign out" controls and the current connection state. It uses only design-system primitives that already exist and does not pre-empt the designed sign-in screens. It passes the layout, accessibility and visual QA checks in light, dark and e-ink modes.
- **FR-013**: The feature MUST ship a runbook for the manual setup (Google Cloud project, consent screen as an unverified production app, web OAuth client, homepage and privacy policy page, Supabase Google provider, redirect addresses, Resend sending from the app's subdomain, required environment variable names) and a check that reports which pieces are ready.
- **FR-014**: The client app MUST serve a static homepage and a `/privacy` page that state what Gmail data is read, that only approved senders' newsletters are stored, that remote images are hidden until allowed, and how to disconnect and delete data.
- **FR-015**: The feature MUST NOT edit the shared data contract or database migrations. A needed change, such as a "needs reconnect" field, is requested through the coordinator.

### Key Entities

- **Reader**: a signed-in person; owns everything below.
- **Gmail account record**: the reader's connected Gmail address, connection time, last sync time and (if the contract allows) a needs-reconnect marker. At most one per reader.
- **Stored Gmail credential**: the long-lived credential, encrypted, with the permissions it was granted. At most one per reader. Never visible to the reader's session.
- **Short-lived access credential**: derived on demand by a worker from the stored credential; never stored.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Chris can go from the deployed dev app's sign-in page to signed in with Gmail connected in under 2 minutes, in one consent screen.
- **SC-002**: A worker can turn Chris's stored credential into working Gmail access on the first try in 100% of runs while access has not been revoked, and gets a clear revoked result in 100% of runs after revoking.
- **SC-003**: Zero credentials appear in the repository, logs, error output, test output or pull request text, verified by an automated secret scan and a log-redaction test.
- **SC-004**: After "Disconnect Gmail", no stored credential and no Gmail account record remain for that reader within 5 seconds, and the worker can no longer read their mail.
- **SC-005**: An email-link sign-in email arrives within 1 minute in at least 95% of tries.
- **SC-006**: A person following the runbook with no prior context reaches a working dev sign-in without asking for outside help.

## Assumptions

- Only the dev environment is set up now; production Google and Supabase settings are repeated later from the same runbook.
- The app stays on its Vercel dev address, which keeps Vercel login protection on (Google does not need to fetch the homepage or privacy page while the app is unverified; revisit before public launch); moving to a custom web address is later.
- The Google app stays unverified (100 users lifetime cap, "unverified app" screen) until public launch; this is accepted for Chris plus a few others.
- Native iOS, Android and desktop sign-in are out of scope; this feature covers the web build only.
- The data contract already holds the Gmail account record, the encrypted credential storage and the functions that save and read the credential. The "needs reconnect since" field is added by the ingest data contract change (spec 013), which this feature builds on. Readers cannot write the Gmail account record, so one more contract function, to store the credential and record the account in one step, is requested through the coordinator and lands with that contract work.
- The Gmail ingest worker, newsletter detection and sender approval are a separate feature (next spec number). This feature only guarantees the credential path.
- Remote images in newsletters stay hidden until the reader allows them; that rule belongs to the ingest and newsletter screens, and is only stated on the privacy page here.
- The designed sign-in screens come with the later client features; this feature's page is deliberately bare.
