# Feature Specification: Invite-only sign-up

**Feature Branch**: `096-invite-only-signup`

**Created**: 2026-12-17

**Status**: Approved by Chris (Dec 17, 2026)

**UI impact**: significant

<!--
  UI impact: does this feature change what any screen shows?
  none: no. minor: yes, small (no new screen). significant: new screens or a visible redesign;
  mockups (Design artifacts) must be exported to specs/NNN-slug/design/ with a README.md and approved
  by Chris before any UI code is written. `pnpm gate spec-check` enforces this.
-->

**Input**: User description: "Invite-only sign-up. Today anyone can create an account (email sign-in link/code or Google). Lock it down so that while the app is invite-only, a person can only create an account if an admin has explicitly invited their email address. Admins (the existing admin section, spec 078) add an email address; the person receives an invitation email from the app inviting them to sign up. The new account can only be created for exactly that invited address, by email sign-in or by Google with that same address. Connecting Gmail is limited to that same invited address: a reader may not connect a different Gmail account. Existing accounts keep working. Admins can see pending invitations, resend or cancel them. Invite-only is a mode that can be turned off later (open sign-up) without code changes. Uninvited people who try to sign up get a clear, friendly message that the app is invite-only." (Chris, project thread, Dec 17 2026: "admins need to be able to, while this is invite-only, add people and have them receive an email inviting them to sign up and limit their signups and gmail connection to only the email address added by the admin".)

## Clarifications

### Session 2026-12-17

- Q: What should the invitation email's button do? → A: Open the app's sign-in page with the invited address filled in; the person then signs in by email code or Google as usual. The email carries no sign-in link or code of its own, so it never expires and a forwarded copy cannot create an account for someone else (Chris).
- Q: What should an uninvited person be able to do on the sign-in page? → A: See a message only (the app is invite-only for now; ask the person who told you about it). There is no request-access form and nothing is stored about them (Chris).
- Q: Should an unused invitation expire? → A: Yes, 30 days after its email was last sent. Resend sends the email again and restarts the 30 days; an expired invitation no longer lets anyone sign up (Chris).
- Q: Do you want mockups of the invite screens and email before building? → A: Yes, mockups first: Admin › Users with invitations and the invite-only switch, the sign-in page's invite-only message, the Gmail refusal, and the invitation email, approved by Chris before any UI code (Chris).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Nobody gets in without an invitation (Priority: P1)

Today anyone who finds the sign-in page can create an account, by asking for a sign-in email or by choosing Google. While the app is invite-only, a new account is created only for an email address an administrator has invited. Anyone else who tries is told, kindly, that the app is invite-only for now, and no account is created for them. People who already have an account sign in exactly as before.

**Why this priority**: This is the lock itself. Without it the rest is decoration, and the app stays open to anyone with the link.

**Independent Test**: With invite-only on and no invitation for an address, try both ways to sign up with that address (sign-in email, Google); check that no account exists afterwards and the person saw the invite-only message. Then sign in with an existing account both ways and check it works.

**Acceptance Scenarios**:

1. **Given** invite-only is on and an address has no invitation and no account, **When** someone asks for a sign-in email for it, **Then** no account is created, no sign-in email is sent, nothing about the address is stored, and the sign-in page says the app is invite-only for now and to ask the person who told them about it.
2. **Given** invite-only is on and a Google account whose address has no invitation and no account, **When** that person chooses Continue with Google and approves, **Then** they come back to the sign-in page signed out, with the same invite-only message, and no account exists.
3. **Given** an existing account, **When** its owner signs in by email or Google, **Then** it works as it does today, whether or not that address was ever invited.
4. **Given** invite-only is on, **When** someone calls the sign-up service directly instead of using the app, **Then** the server refuses to create the account; the app hiding a button is never the only guard.

---

### User Story 2 - An administrator invites someone and they join (Priority: P1)

An administrator opens Admin › Users, chooses Invite, types a person's email address and sends. The person gets an email from the app saying they have been invited to the news reader, with a button that opens the app's sign-in page with their address already filled in. They sign in with that address, by the sign-in email or by Google with the same Google account, and their account is created. From then on the invitation shows as accepted.

**Why this priority**: Without a way in for invited people the lock keeps everyone out, including the friends Chris wants to let in.

**Independent Test**: As an administrator, invite a fresh address; check the invitation email arrives, follow its button, sign up with that address (once by email, once by Google with a second fresh address), and check each account exists and each invitation shows as accepted.

**Acceptance Scenarios**:

1. **Given** an administrator on Admin › Users, **When** they invite a valid address that has no account and no open invitation, **Then** the invitation is saved, the person receives the invitation email within a few minutes, and the invitation is listed as waiting with who sent it and when.
2. **Given** a waiting invitation, **When** the invited person signs up with exactly that address (letter case and surrounding spaces ignored) by email or by Google, **Then** their account is created, they go through first-run setup as any new reader does, and the invitation shows as accepted with the date.
3. **Given** a waiting invitation for one address, **When** the person tries to sign up with Google using a different Google address, **Then** no account is created and they are told the invitation is for the invited address and to use that one.
4. **Given** an address that already has an account, **When** an administrator tries to invite it, **Then** the app says the person already has an account and sends nothing.
5. **Given** a text that is not a valid email address, **When** an administrator tries to invite it, **Then** the app says so and saves nothing.

---

### User Story 3 - Gmail is the invited address only (Priority: P1)

A reader can connect only the Gmail account whose address is the same as their own account's address, the one they were invited with. If they pick another Google account when connecting Gmail, the app refuses it, keeps nothing from that account, and tells them to connect the Gmail account for their own address.

**Why this priority**: Chris asked for it explicitly: the invitation grants access for one mailbox, not for any mailbox the person controls. It also keeps the app inside the Google app's limited user count.

**Independent Test**: As a reader, start Connect Gmail and pick a Google account with a different address; check the app shows the refusal, stores no token, and Gmail stays not connected. Then connect the matching Google account and check it works.

**Acceptance Scenarios**:

1. **Given** a reader signed in as one address, **When** they connect Gmail and pick a Google account with a different address, **Then** the connection is refused, no access to that mailbox is kept, no mail from it is read, and the app says Gmail must be the reader's own address.
2. **Given** a reader, **When** they connect the Gmail account with their own address, **Then** it connects as it does today.
3. **Given** the first-run setup's Gmail step, **When** the reader picks a different Google account there, **Then** the same refusal appears in setup and they can try again or skip.
4. **Given** someone calls the server's connect step directly with a different mailbox, **Then** the server refuses it; the app's check is never the only guard.

---

### User Story 4 - Administrators manage invitations (Priority: P2)

On Admin › Users, administrators see the invitations alongside the accounts: who was invited, by whom, when, and whether each is waiting or accepted. They can send a waiting invitation's email again, or cancel it, after which the address can no longer sign up.

**Why this priority**: Invitations get lost in spam and people change their minds; without resend and cancel, a mistake needs a database edit.

**Independent Test**: Invite an address, resend it (a second email arrives), cancel it, then try to sign up with that address and check it is refused with the invite-only message.

**Acceptance Scenarios**:

1. **Given** waiting invitations, **When** an administrator opens Admin › Users, **Then** they see each waiting or expired invitation with its address, who invited it and when, when its email was last sent and when it expires or expired.
2. **Given** a waiting or expired invitation, **When** an administrator chooses Resend, **Then** the email goes out again, the last-sent time updates and the invitation is valid for another 30 days.
3. **Given** a waiting or expired invitation, **When** an administrator cancels it, **Then** it leaves the waiting list and that address can no longer create an account while invite-only is on.
4. **Given** an ordinary reader, **When** they ask the server for invitations or try to invite, resend or cancel, **Then** they are refused and nothing changes.
5. **Given** an invitation whose email was last sent more than 30 days ago, **When** the person tries to sign up with that address, **Then** they get the invite-only message and no account is created.

---

### User Story 5 - Invite-only can be switched off later (Priority: P3)

The owner can turn invite-only off from the admin section, which lets anyone sign up again, and turn it back on. Turning it off does not change the Gmail rule: a reader still connects only their own address.

**Why this priority**: Chris described invite-only as how things work "while this is invite-only"; opening up later should be a switch, not new code. It is P3 because nobody needs it yet.

**Independent Test**: As the owner, turn invite-only off; sign up with an uninvited address and check it works; turn it back on and check a new uninvited address is refused. As another administrator, check the switch is not offered and the server refuses a direct call.

**Acceptance Scenarios**:

1. **Given** invite-only is on, **When** the owner turns it off, **Then** anyone can create an account by email or Google, and waiting invitations stay usable.
2. **Given** invite-only is off, **When** the owner turns it on, **Then** new accounts again need an invitation; accounts created while it was off keep working.
3. **Given** an administrator who is not the owner, **When** they open the admin section, **Then** they see whether invite-only is on but cannot change it.

---

### Edge Cases

- An address invited twice: the second invite is refused while one is waiting, and the administrator is pointed to Resend.
- An invitation cancelled or expired after its email was sent: the email's button still opens the sign-in page, which then shows the invite-only message.
- The invited person's address differs only in letter case or surrounding spaces: treated as the same address. Other variations (Gmail dots, plus suffixes) are different addresses.
- A deleted account (Admin › Users, spec 078) whose owner tries to come back: they need a new invitation while invite-only is on.
- A suspended account (spec 078) stays suspended; inviting its address is refused because the account exists.
- The invitation email fails to send: the invitation is still saved as waiting, the administrator sees that the email did not go out, and can Resend.
- Too many invitations in a short time: email sending follows the existing sign-in email sending limit; the app says so when it is hit instead of failing silently.
- A reader whose Gmail was connected before this feature with an address that differs from their account: none exist on dev today (checked Dec 17 2026, both accounts match); if one exists when this ships, it keeps working until the reader disconnects, and reconnecting follows the new rule.
- The owner's and other administrators' own accounts are never blocked by this feature.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The system MUST have an invite-only setting, on by default when this feature ships, that only the owner (spec 078) can change from the admin section; every administrator can see its state.
- **FR-002**: While invite-only is on, the server MUST refuse to create an account for an address without a waiting invitation, for every way an account can be created (sign-in email or code, Google, or a direct call to the sign-up service).
- **FR-003**: Existing accounts MUST sign in exactly as before by every method, whatever the setting and whether or not they were invited.
- **FR-004**: A person refused under FR-002 MUST see a friendly message on the sign-in page saying the app is invite-only for now; no sign-in email is sent to an uninvited address, and no account or partial record is left behind.
- **FR-005**: Administrators MUST be able to invite one email address at a time from Admin › Users; the address is trimmed and compared without letter case, must be a valid email address, must not already have an account, and must not already have a waiting invitation.
- **FR-006**: Inviting MUST send the person an invitation email from the app's own sender, in the app's existing email style, naming the app and that they were invited, with a button to the app's sign-in page that pre-fills the invited address. The email MUST NOT contain a sign-in link or code that signs them in by itself; signing in uses the normal sign-in methods, so the email's button keeps working for as long as the invitation does.
- **FR-007**: A waiting invitation MUST let exactly its address create an account, by sign-in email or code, or by Google with a Google account of that same address. When the account is created the invitation MUST be marked accepted with the date and the new account.
- **FR-008**: A waiting invitation MUST expire 30 days after its email was last sent; an expired invitation MUST NOT let anyone create an account. Resending an expired or waiting invitation MUST send the email again and make it valid for another 30 days. Inviting an address whose invitation expired MUST act as a resend.
- **FR-009**: Administrators MUST see every waiting and expired invitation (address, who invited, invited at, email last sent, when it expires or expired, whether the last send failed) and accepted invitations (address, accepted at), and MUST be able to resend or cancel a waiting or expired invitation.
- **FR-010**: Only administrators MUST be able to read, create, resend or cancel invitations; the server MUST refuse everyone else, whatever the app shows.
- **FR-011**: A reader MUST be able to connect only the Gmail account whose address equals their account's address (trimmed, without letter case); the server MUST refuse any other, keep no token or access for it, and read no mail from it, for every reader and whatever the invite-only setting.
- **FR-012**: When a Gmail connection is refused under FR-011, Settings and first-run setup MUST tell the reader that Gmail must be their own address, naming that address, and let them try again; first-run setup also lets them skip.
- **FR-013**: Invitations MUST hold only the address, who invited, timestamps and status; they MUST be deleted with nothing left over when an administrator cancels them, and the accepted record MUST go when its account is deleted.
- **FR-014**: The invite-only message and the Gmail refusal MUST work on every platform the app runs on (web, installed web app, iOS, Android, desktop), including the Google sign-in return paths of the native shells (spec 028).

### Key Entities

- **Invitation**: an email address an administrator allowed to join. Holds the address, the administrator who invited it, when it was invited, when its email was last sent and whether that send failed, its state (waiting, expired or accepted), when it expires, and, once accepted, when and which account.
- **Sign-up setting**: one app-wide value saying whether invite-only is on, and who changed it last and when.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: With invite-only on, 100% of sign-up attempts from uninvited addresses, by every method including direct calls to the server, end with no account created (checked by automated tests for each method).
- **SC-002**: An invited person can go from the invitation email to a working account in under 2 minutes.
- **SC-003**: 100% of attempts to connect a Gmail account whose address differs from the reader's own are refused, with no token or mail kept (checked by automated tests).
- **SC-004**: Both existing accounts on dev keep signing in and syncing Gmail with no action from their owners after this ships.
- **SC-005**: An administrator can invite someone in under 30 seconds and see the invitation listed straight away.

## Assumptions

- Only administrators invite; ordinary readers cannot invite friends in this feature.
- Anyone can still see the landing page and sign-in page; only account creation is locked.
- The Gmail rule (FR-011) applies to everyone, not only invited readers, because both existing dev accounts already use the same address for their account and their Gmail (checked Dec 17 2026), and it keeps each account to one mailbox.
- The Google app stays "in production, unverified" with its limit of 100 Google users; invite-only keeps the app well under that.
- Invitation emails go out through the app's existing email sender (Resend, from no-reply@news-reader.chrishacker.io) and count toward its sending limit.
- Admin › Users (spec 078) is where invitations live; this adds an Invite action, an invitations list and a small invite-only switch to that screen. Mockups of it, the sign-in message, the Gmail refusal and the invitation email come before any UI code.
- Production does not exist yet; dev gets the feature on merge like every other change, with invite-only on.
