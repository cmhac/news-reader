# Feature Specification: Search Bluesky accounts when adding outlets

**Feature Branch**: `106-bluesky-account-search`

**Created**: 2026-12-18

**Status**: Approved (Chris, Dec 18 2026)

**UI impact**: significant

**Input**: User description: "In the admin new outlet setup section, I want to be able to more robustly search for Blue Sky accounts. So, like right now you have to type in the exact handle. That's kind of a pain. What I'd really like to be able to do is just type in the name of a publication and have it find me search results that I can pick from. It's especially important to me as well, if we can, to include the information on whether the account is like verified by Blue Sky. That's a really helpful signal for me while discovering this. And I'd like to be able to like view their entire profile if I can." (Chris, Dec 18)

## Context

Today, Admin › Outlets › Add outlet (and Add account on an existing outlet, spec 078) has one box, "Bluesky handle", and a Look up button. It only works when the administrator already knows the exact handle (for example `tampabaytimes.bsky.social`). After a lookup the screen shows the account (avatar, name, handle, its proof for the outlet's domain), its recent link-card activity, and the outlet details filled in from it.

Bluesky's public directory can search accounts by name, and each account it returns carries Bluesky's own verification: whether the account has a blue check, and who granted it (Bluesky itself, or a trusted verifier such as a news organisation verifying its own staff and sections). Bluesky can also report that a check an account once had is no longer valid (for example the account `theathletic.com` on Dec 18 2026). These were checked against the live public directory on Dec 18 2026.

## Clarifications

### Session 2026-12-18

- Q: Where should a Bluesky account's full profile open from the search results? → A: Inside Admin, with an Open on Bluesky link (Chris).
- Q: How should the search results be ordered? → A: Bluesky's own order; the app does not re-rank (Chris).
- Q: Should each search result show the account's follower count? → A: Yes, in the list (Chris).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Find an outlet's account by its name (Priority: P1)

An administrator opens Add outlet and types the publication's name, such as "Tampa Bay Times", into the search box. A list of matching Bluesky accounts appears. Each result shows the avatar, display name, handle, the start of the bio, and the account's verification. The administrator picks one, and the screen continues exactly as a lookup does today: the chosen account, its proof for the outlet's domain, its recent link-card activity, and the filled-in outlet details.

**Why this priority**: It is the core of the request. Without it the administrator has to find the handle elsewhere first.

**Independent Test**: In Admin, open Add outlet, type "Tampa Bay Times", search, and pick `tampabaytimes.bsky.social` from the results; the account, its activity and the prefilled details appear, and Add outlet saves it as today.

**Acceptance Scenarios**:

1. **Given** Add outlet is open, **When** the administrator types a publication name and searches, **Then** up to 25 matching accounts are listed in the order Bluesky ranks them.
2. **Given** results are listed, **When** the administrator picks one, **Then** the results close and the screen shows that account exactly as a handle lookup does today (proof, recent activity, prefilled details, Add outlet and Cancel).
3. **Given** an account has been picked, **When** the administrator searches again, **Then** the earlier choice is cleared and the new results are shown; nothing has been saved.
4. **Given** Add account on an existing outlet, **When** the administrator searches by name and picks a result, **Then** the account is checked against that outlet's domain as today and nothing about the outlet's details is prefilled.
5. **Given** the search finds no accounts, **When** results would show, **Then** the screen says no Bluesky accounts matched and suggests trying the outlet's web domain or a shorter name.

---

### User Story 2 - See verification at a glance (Priority: P1)

In the results list, every account shows its Bluesky verification so the administrator can tell an outlet's real account from fan, mirror, bot and staff accounts. A verified account shows a check and who verified it: "Verified by Bluesky", or "Verified by The Washington Post" when a trusted verifier granted it. An account that is itself a trusted verifier is marked as such. An account whose check Bluesky reports as no longer valid says so. An account with a handle on its own web domain shows that domain, since that is also proof (spec 078).

**Why this priority**: Chris named it as the most helpful signal when discovering accounts.

**Independent Test**: Search "Washington Post"; `washingtonpost.com` shows Verified by Bluesky and Trusted verifier; `postopinions.bsky.social` shows Verified by The Washington Post; an unverified fan account shows no check.

**Acceptance Scenarios**:

1. **Given** a result Bluesky verifies itself, **When** results show, **Then** it reads "Verified by Bluesky" with a check mark.
2. **Given** a result verified by a trusted verifier, **When** results show, **Then** it reads "Verified by" and the verifier's name.
3. **Given** a result whose verification Bluesky reports as not valid, **When** results show, **Then** it reads "Check no longer valid" with no check mark.
4. **Given** a result that is a trusted verifier, **When** results show, **Then** it also reads "Trusted verifier".
5. **Given** a result with no verification, **When** results show, **Then** no verification text or mark appears for it (its domain handle, if any, still shows).
6. **Given** any result, **When** a screen reader reads it, **Then** the verification is read as text, not conveyed by an icon or colour alone.

---

### User Story 3 - View an account's whole profile before choosing (Priority: P2)

From a result, the administrator opens the account's profile inside the admin screen: banner, avatar, display name, handle, full bio, verification (with every verifier listed), follower, following and post counts, when the account was created, and its recent posts with their link cards. A link opens the profile on bsky.app in a new tab. From the profile the administrator can choose this account (which continues as in Story 1) or go back to the results with the list and scroll position unchanged.

**Why this priority**: Chris asked for it "if I can". Results alone usually decide it; the profile helps with close calls.

**Independent Test**: Search "The Athletic", open the profile of `theathletic.com`, see its counts, bio and recent posts, go back to the same results, then choose it from the profile.

**Acceptance Scenarios**:

1. **Given** a result, **When** the administrator opens its profile, **Then** the profile shows banner, avatar, name, handle, full bio, verification, follower, following and post counts, creation date, and the newest posts.
2. **Given** a profile is open, **When** the administrator selects Back to results, **Then** the same results return without a new search.
3. **Given** a profile is open, **When** the administrator selects Choose this account, **Then** the flow continues as if the result had been picked from the list.
4. **Given** a profile is open, **When** the administrator selects Open on Bluesky, **Then** the account's bsky.app profile opens in a new tab (the platform's browser on phones and desktop, as links do elsewhere in the app).
5. **Given** Bluesky does not return the profile's posts, **When** the profile shows, **Then** the rest of the profile still shows with a short note that recent posts could not be loaded.

---

### User Story 4 - An exact handle or link still works (Priority: P2)

Typing an exact handle, an @handle or a bsky.app profile link into the same box goes straight to that account, as today, without a results list.

**Why this priority**: Keeps the fast path for when the handle is already known.

**Independent Test**: Type `@nytimes.com` and search; the account shows directly as today.

**Acceptance Scenarios**:

1. **Given** the box holds a bsky.app profile link or text that starts with @, **When** the administrator searches, **Then** the account is looked up directly as today.
2. **Given** the box holds a single word containing a dot and no spaces (such as `nytimes.com`), **When** the administrator searches, **Then** that handle is looked up directly and, if Bluesky has no such handle, a name search runs instead.
3. **Given** the box holds words with spaces, **When** the administrator searches, **Then** a name search runs.

### Edge Cases

- Bluesky cannot be reached or answers with an error: the screen says Bluesky could not be reached and to try again; nothing changes.
- A result is already listed under an outlet: the result says which outlet; picking it shows today's "already listed" notice.
- More than 25 matches: a "Show more" control loads the next page of results from Bluesky.
- A result has no display name or avatar: the handle and a blank avatar circle show instead, as today.
- A result has adult-content or other moderation labels from Bluesky: no special handling; this is an admin tool and the label is not shown.
- Very long display names or bios: they wrap or are cut to a few lines in the list without overlapping other elements, in light, dark and e-ink modes and on phones.
- The administrator types and searches several times quickly: only the latest search's results are shown.
- Banners and avatars load straight from Bluesky's image service, as elsewhere in the app; a missing image shows a plain background.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Add outlet and Add account MUST offer one box that accepts a publication name, a handle, an @handle or a bsky.app profile link, with one button to search.
- **FR-002**: A name search MUST list up to 25 matching Bluesky accounts in Bluesky's own order, with a way to load more.
- **FR-003**: Each result MUST show avatar, display name (or handle), handle, follower count, the first lines of the bio, and the account’s verification as described in Story 2.
- **FR-004**: Verification MUST come from Bluesky's own verification data for that account: verified (and by whom), check no longer valid, trusted verifier, or none. The app MUST NOT decide verification itself.
- **FR-005**: A result already listed under an outlet MUST say which outlet.
- **FR-006**: Picking a result MUST continue into the existing flow (spec 078): proof for the domain, recent link-card activity, prefilled details for a new outlet, the unverified confirmation, and saving. The proof rules (domain handle, then Bluesky-verified, then unverified) do not change.
- **FR-007**: Each result MUST offer a profile view with the content listed in Story 3, Back to results, Choose this account, and Open on Bluesky.
- **FR-008**: The profile view MUST list every verification Bluesky reports for the account with the verifier's name and whether Bluesky treats it as valid.
- **FR-009**: An exact handle, @handle or bsky.app link MUST still go straight to that account (Story 4).
- **FR-010**: Only Bluesky's public directory MUST be contacted, from the administrator's own browser, with no sign-in or key, as today (spec 078 FR-013). Nothing is stored until the administrator adds the account.
- **FR-011**: The feature MUST stay admin-only, inside the existing Admin section.
- **FR-012**: Results and the profile view MUST work by keyboard and screen reader, and on phone, tablet and computer widths, in light, dark and e-ink modes.
- **FR-013**: When Bluesky cannot be reached, the screen MUST say so plainly and leave everything unchanged.

### Key Entities

- **Account result**: one Bluesky account returned by a name search: handle, display name, avatar, bio, verification, and whether it is already listed under an outlet.
- **Verification**: Bluesky's statement about an account: overall status (verified, no longer valid, none), whether the account is itself a trusted verifier, and the list of verifiers with each one's name and validity.
- **Account profile**: the fuller view of one account: banner, counts, creation date, bio, verification and recent posts with link cards.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Starting from Add outlet with only a publication's name, the administrator reaches the prefilled outlet form for its official account in under 30 seconds, without leaving the app.
- **SC-002**: For the outlets already seeded (5 accounts on dev), searching each outlet's name lists its account on the first page of results.
- **SC-003**: Every result that Bluesky reports as verified shows who verified it; every result Bluesky reports as no longer valid says so; no unverified result shows a check.
- **SC-004**: The profile view opens from a result and returns to the same results without a new search.
- **SC-005**: Typing an exact handle still reaches the account in one search, as today.

## Assumptions

- Bluesky's public directory search by name, and the verification it returns with each account, stay available without a key (checked live Dec 18 2026).
- The order of results is Bluesky's; the app does not re-rank by verification or followers.
- The list shows each account’s follower count (one extra request to Bluesky per page of results); following and post counts appear only in the profile view.
- Recent posts in the profile view are the newest 20 posts, with link cards shown as in the existing activity list; the activity count used for the outlet decision (spec 078) does not change.
- Moderation labels and blocked or deleted accounts are not handled specially; Bluesky's search already leaves out accounts it hides.
- No change to the data contract, the database or the ingest.
