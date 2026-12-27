# Feature Specification: Learn short-link services from outlets' own accounts

**Feature Branch**: `123-learn-short-links`

**Created**: 2026-12-27

**Status**: Approved (Chris, 2026-12-27)

**UI impact**: significant

**Input**: User description: "I want a closer look on the grist short link issue tho. Perhaps we need better/more robust short link handling?" and "Let's move the short link change into a new thread." (Chris, Dec 27)

## Background

Many outlets post short links on Bluesky, such as `dlvr.it/TWqbnw`, instead of the story's own address. News reader follows a short link only when the service is one of 11 on a fixed list. A link to any other service is skipped, and the run still counts as a success.

What that costs today, checked Dec 27:

- **Grist has no stories in News reader.** It uses dlvr.it, which isn't listed. In the past 7 days, 12 of its 12 link posts were skipped. All 16 read since it was added on Dec 18 were.
- **It would happen again.** Recent posts from 67 official accounts used 10 short-link services that aren't on the list: reut.rs, cbsn.ws, nbcnews.to, n.pr, cnn.it, interc.pt, cal.news, dlvr.it, propub.li and ow.ly. Every link Reuters and CBS News posted would have been skipped.
- **Nothing says so.** Admin shows Grist as read every 10 minutes, with no warning.

## The approved tradeoff

**News reader will sometimes make one request to an address that turns out not to be a short-link service.** Today's rule (spec 018) forbids any request to an address that isn't on the list, so that we never contact a publisher's site. This spec relaxes that rule in one narrow case.

What limits it:

- Only an outlet's own listed account can trigger a request. A stranger's post never can.
- Only links that look like short links are asked about: one short code after the site name, 15 characters at most, with nothing after it. In the 67-account sample this picked out all 10 missing services and none of the ordinary sites. An ordinary site with an address that short, such as `example.org/about`, would get a request.
- News reader reads only where the address redirects. It never reads or stores a page.
- An address that answers with a page is not asked again. One that gives an unclear answer is asked about three links at most.
- A request to a private network address is refused, and every request has a firm 10-second limit from start to finish.
- The request goes out without first checking the site's robots.txt, because that check would be a second request.

The alternative was to keep the fixed list, add the 10 services by hand, and rely on the new Admin warning to catch the next one. That never contacts an unknown site, but each new service would cost a code change, and stories would be missed until someone made it.

## Clarifications

### Session 2026-12-27

- Q: May News reader send one request to an unknown address that an outlet's own account links to, to learn whether it is a short-link service? → A: Yes. Chris approved it after a security review of the idea, over the alternative of a fixed list.
- Q: What did that review add? → A: A firm 10-second limit on each whole request, so that a site answering very slowly can't hold up the news job (FR-024), with tests for that and for the refusal of private addresses (FR-023).

Everything else has a default, listed under Assumptions.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Stories arrive whatever short-link service an outlet uses (Priority: P1)

Chris follows Grist. Its next post uses dlvr.it. News reader asks dlvr.it where the link goes, sees that it leads to grist.org, adds the story and remembers dlvr.it. From then on Grist's stories arrive like any other outlet's.

**Why this priority**: It fixes the missing stories. The rest helps notice and repair the cases this can't.

**Independent Test**: With saved Grist posts and a stand-in for dlvr.it, run one pass. The stories exist under Grist, dlvr.it is remembered for Grist, and no request reached grist.org.

**Acceptance Scenarios**:

1. **Given** an outlet's account posts a short-looking link to an unknown service, **When** the service redirects to the outlet's own site, **Then** the story is added and the service is remembered for that outlet.
2. **Given** a remembered service, **When** any listed account posts a link to it, **Then** the link is followed the way links on today's list are.
3. **Given** an unknown service that redirects to a known one, which leads to the outlet's site (n.pr goes through trib.al), **When** the pass runs, **Then** the story is added and the unknown service is remembered.
4. **Given** a link to an unknown site that doesn't look like a short link, **When** the pass runs, **Then** the post is skipped and nothing is requested.
5. **Given** an unknown address that answers with a page instead of a redirect, **When** the pass runs, **Then** the post is skipped and that address is never asked again for that outlet, unless an admin asks.
6. **Given** a link to a site that belongs to another outlet in News reader, **When** the pass runs, **Then** the post is skipped and nothing is requested.

---

### User Story 2 - The past week's missed stories come back (Priority: P1)

Once News reader learns dlvr.it, Grist's stories from the past 7 days appear too, each at the time Grist posted it.

**Why this priority**: Without it, learning a service late still loses every story posted before.

**Independent Test**: Run a pass where the service is out of reach, so posts are skipped. Make it reachable, run again, and check that the skipped stories exist with their original times and no duplicates.

**Acceptance Scenarios**:

1. **Given** a service has just been learned for an outlet, **When** the next pass finishes, **Then** every post from the past 7 days whose link leads to the outlet's site has a story.
2. **Given** a recovered story, **When** a reader opens the feed, **Then** it sits where its post time puts it, not at the top.
3. **Given** this feature has just been released, **When** the first passes run, **Then** every active account's past 7 days are looked at once, so Grist is repaired without anyone doing anything.
4. **Given** a story that is already in News reader, **When** the past week is read again, **Then** it is not added twice and its place in the feed doesn't change.

---

### User Story 3 - Admin warns when an outlet's stories are being skipped (Priority: P2)

Chris opens Admin and sees an outlet under Needs attention because most of its story links were skipped. Its page says how many and where they went. If a short-link service couldn't be confirmed, he can ask for another check.

**Why this priority**: Learning won't cover everything. Today the only sign is an outlet that stays quiet.

**Independent Test**: With an account whose week holds 12 link posts, 12 of them skipped, open Admin. The outlet is under Needs attention and its page shows the counts and the site.

**Acceptance Scenarios**:

1. **Given** an active account with at least 5 link posts in the past 7 days and more than half skipped, **When** Chris opens Outlets, **Then** the outlet is under Needs attention, marked "Most stories skipped".
2. **Given** that outlet, **When** he opens it, **Then** the account shows how many links were skipped out of how many, and the site most of them went to.
3. **Given** the site is a possible short-link service that couldn't be confirmed, **When** he taps Check again, **Then** the next pass asks it again, and Admin says so.
4. **Given** the skipped links go to ordinary sites, **When** he opens the outlet, **Then** the warning says so and offers no check, because a check can't help.
5. **Given** the cause is fixed and the stories are recovered, **When** the pass finishes, **Then** the warning is gone.
6. **Given** an outlet that has taught News reader a service, **When** he opens it, **Then** its details list that service.

---

### User Story 4 - The same check when adding an outlet (Priority: P3)

Before Chris adds an outlet, the Recent activity section tells him if most of its links go to a service News reader hasn't seen, or to other sites.

**Why this priority**: It answers "will this outlet work?" at the moment he decides. The outlet is still learned from without it.

**Independent Test**: In the sample Admin, choose an account whose cards use an unknown service. The note names the service and nothing was requested from it.

**Acceptance Scenarios**:

1. **Given** more than half of an account's recent story links go to one unknown short-looking service, **When** Chris chooses the account, **Then** a note names it and says it is checked after he adds the outlet.
2. **Given** more than half go to other sites, **When** he chooses the account, **Then** a note says those stories would be skipped.
3. **Given** the links go to the outlet's own site or known services, **When** he chooses the account, **Then** no note appears.
4. **Given** he changes the web domain field, **When** the new domain matches the links, **Then** the note goes away.
5. **Given** he adds the outlet, **When** its first pass runs, **Then** the service is checked and its stories arrive in that same pass.

---

### Edge Cases

- **The service is down or slow.** For a known service the post waits and is tried again for up to 24 hours, as today. For an unconfirmed one, each link is asked only once, so the next pass tries another of the outlet's links from the past week. The third try waits at least 6 hours, so a short outage doesn't use up all three. When one confirms the service, the missed posts are read again (FR-011).
- **The first link goes somewhere else.** An outlet may use its service to link to a partner or a podcast. A redirect elsewhere is an unclear answer, so up to three different links are tried before the service is set aside.
- **A redirect to the same site**, such as from `http` to `https` or to a `www` address: followed once, within the limit of five requests per link.
- **An unknown address redirects to another unknown address**: the second one is not asked. The first is treated as unclear.
- **A learned service later leads off the outlet's site**: that post is skipped, as today. The service stays remembered. A wrongly remembered service can't add a wrong story, because every link must still end on the outlet's own site.
- **A link leads to a page on the outlet's site that isn't a story.** One propub.li link led to ProPublica's donation page at give.propublica.org. News reader accepts any address on an outlet's site today, and this spec doesn't change that. The publication registry's domain rules will.
- **An outlet has a second domain**, such as High Country News and hcn.org: not a short link. The warning shows it; the registry's domain rules fix it.
- **An outlet that recommends other sites' stories**, such as Longreads: the warning is accurate and stays until the registry lets an outlet link elsewhere.
- **Two outlets use the same service**: the second benefits at once from what the first taught. The service is then marked as general.
- **A site answers a little at a time to keep the request open**: the request is dropped at 10 seconds and counted as a failed answer.
- **A name that points to a private network**: refused, and counted as a failed answer.
- **A quiet outlet** with fewer than 5 link posts in a week: no warning, since the sample is too small.

## Requirements *(mandatory)*

### Functional Requirements

#### Learning a service

- **FR-001**: When a listed, active account posts a link card to an address that is not on the outlet's domain, not a known short-link service and not on the domain of another outlet in News reader, the pass MUST ask that address where it redirects, provided the link looks like a short link (FR-002). Nothing else MUST trigger a request to an unknown address.
- **FR-002**: A link looks like a short link when it has exactly one path part, of 15 characters or fewer, and no query. Any other link to an unknown address MUST be skipped without a request.
- **FR-003**: The pass MUST read only the redirect. It MUST NOT read or keep the page, send cookies or credentials, or run anything it receives. The rules of spec 018 FR-014 apply (identifiable user agent, time limit, five requests per link, spacing).
- **FR-004**: From an unknown address the pass MAY continue only to the same site or to a known service. It MUST stop at the first address that is neither and MUST NOT request it.
- **FR-005**: If the link ends on the outlet's own domain, the pass MUST accept the story and remember the service for that outlet. A remembered service MUST be treated as known for every listed account from then on.
- **FR-006**: If the address answers with a page, it MUST be set aside for that outlet after that one request. If it redirects elsewhere, fails or doesn't answer, it MUST be set aside after three different links. An address that is set aside MUST NOT be asked again for that outlet until an admin asks (FR-016).
- **FR-007**: The pass MUST refuse any request to a private, local or reserved network address, including when a public name points to one, and any port other than the standard web ports. The check MUST apply to the address actually connected to, on every hop.
- **FR-008**: One pass MUST ask at most 10 unknown addresses. The rest wait for the next pass and are not lost.
- **FR-024**: Every request to a short-link service or unknown address MUST end within 10 seconds in total, however slowly the answer arrives. A request that reaches the limit counts as a failed answer.
- **FR-009**: Today's list of 11 services MUST stay as the starting set, so nothing that works now needs relearning.
- **FR-010**: For each remembered service News reader MUST store which outlets it was confirmed for, and whether it is one outlet's own (such as nyti.ms) or general (such as bit.ly or dlvr.it). A service MUST be general when it is on a short reviewed list of general services or has been confirmed for two or more outlets. The publication registry (spec 124) reads this and never adds to it.

#### Recovering missed stories

- **FR-011**: When a service is first confirmed for an outlet, News reader MUST read that outlet's posts from the past 7 days again and add every story it missed. For an account added more recently, it goes back no further than 24 hours before the account was added.
- **FR-012**: On release, every active account's past 7 days MUST be read again once.
- **FR-013**: A recovered story MUST take its feed time from its first post, as every story does. Reading posts again MUST NOT duplicate stories, move them or count posts twice.
- **FR-014**: News reader MUST keep a record of each skipped link post for 7 days, then delete it: the post's address, its link, the reason and the time. It MUST NOT keep the post's text, headline or image. A post that becomes a story MUST lose its record.

#### Admin

- **FR-015**: An active outlet MUST be under Needs attention, marked "Most stories skipped", when any of its active accounts had at least 5 link posts in the past 7 days and more than half were skipped because the link led elsewhere or couldn't be followed. Reposts, replies and posts without a link card don't count. When an outlet also has a failing or moved account, that problem is shown instead, as it is more urgent.
- **FR-016**: The account MUST show the number of links skipped out of the total, and the site most of them went to. When that site is a possible service that was set aside, it MUST offer Check again. The next pass then asks again, with a fresh limit of three links.
- **FR-017**: An outlet's details MUST list the services confirmed for it, when there are any.
- **FR-018**: Add outlet MUST show a note when more than half of the account's recent story links, and at least 5, go to one unknown short-looking address, or to other sites. It works this out from the posts it already loads. It MUST NOT request the links.
- **FR-019**: Only admins can see this information or ask for another check.
- **FR-020**: All new text MUST follow the `ui-copy` skill, and match the approved mockups in `design/`.

#### Changes to spec 018

- **FR-021**: This spec replaces three requirements of `018-bluesky-news-ingest`, and that folder's README MUST say so:
  - **018 FR-011** (ask only known services): a known service now includes one that was learned, and an unknown address may be asked under FR-001 to FR-008.
  - **018 FR-013** (a host not on the reviewed list is never followed): the reviewed list becomes the starting set.
  - **018 FR-047** (a test fails on a request to any other host): the test MUST now fail on any request outside Bluesky, known services, the database and an unknown address allowed by FR-001 to FR-008.
- **FR-022**: 018 FR-012 is narrowed to match: News reader still never reads a publisher's page, feed or sitemap. The one request in FR-001 may reach a site that turns out to be a publisher's. 018 FR-009 is narrowed by the 7-day record in FR-014.
- **FR-023**: Every part MUST be tested with saved answers and stand-ins, never live services. The saved cases MUST include each of the 10 missing services, the two-step n.pr case, a page instead of a redirect, a redirect elsewhere, a timeout, an answer that arrives too slowly, a loop, an address written as a private number and a name that points to a private address.

### Key Entities

- **Short-link service**: a site that redirects short codes. Has a host name and whether it is one outlet's own or general.
- **Outlet and service**: what News reader knows about one service for one outlet: confirmed, being checked or set aside; how many links were tried; an example link; when it was last asked.
- **Skipped link post**: a post skipped because of its link. Post address, account, link, reason, time. Kept 7 days.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Within 30 minutes of release on dev, every Grist link post from the past 7 days that leads to grist.org has a story, with nobody taking any action.
- **SC-002**: Using saved posts from the accounts that use the 10 missing services, 100% of short links that lead to the outlet's own site become stories.
- **SC-003**: Using the saved links from the 67-account sample, no request goes to an ordinary site.
- **SC-004**: A story behind a service News reader has never seen appears within 20 minutes of its post, when the service answers.
- **SC-005**: An outlet that starts losing most of its stories is marked in Admin by the pass after its fifth link post in a week, and the mark is gone by the pass after the cause is fixed.
- **SC-006**: Over a week on dev, no unknown address gets more than three requests for the same outlet's links, not counting redirects within the same site.
- **SC-007**: Normal passes still finish in under 2 minutes, and the running cost doesn't change.

## Assumptions

- **15 characters is a judgment call.** The longest code in the sample had 11. A service with longer or two-part codes would be missed, and the warning would show it. Slate's wallhop.io links are one example: they carry the whole story address, and the service answers with a page. They were 4 of Slate's 97 links.
- **Outlets marked unverified can teach a service too.** An admin added them on purpose, and every link must still end on the outlet's own site.
- **Recovery reads Bluesky again instead of saving each post.** The proposal said to keep dropped posts for a week. Reading them again gives the same result, also covers posts from before release, and leaves less to store. The small record in FR-014 is only for the warning.
- **The warning never sends a push alert.** It's in Admin only.
- **Adding an outlet can't check a service on the spot**, because a web page isn't allowed to see where another site redirects. The first pass does it, within about 10 minutes.
- **There is no screen for editing services.** A wrongly remembered one can't add a wrong story, so removing it has no use yet.
- On dev today, only Grist and Longreads would be marked: 12 of 12 and 6 of 6 links skipped in the past 7 days. Miami Herald (24 of 419) and ProPublica (6 of 58) would not.

### Out of scope

- An outlet's extra domains, sections and links to other sites, links from strangers' posts, and publishers' feeds: all in spec 124, which builds on this one.
- Posts without a link card, which are still skipped.
