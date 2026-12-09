# Feature Specification: Bluesky news ingest

**Feature Branch**: `018-bluesky-news-ingest`

**Created**: 2026-12-09

**Status**: Draft

**UI impact**: none

**Input**: User description: "Bluesky news ingest: rebuild the news feed ingest around each outlet's official Bluesky account, replacing the RSS/sitemap poller and the Open Graph enricher as the way news items get into the app (Chris's decision, Dec 9 2026, after the spike in project files research/bluesky-spike-dec9 and report https://claude.ai/artifact/2wP1itmBA9iNRLvAwAAHPs). A scheduled job (every 10 minutes, dev and prod) reads new posts from the catalogue's official outlet Bluesky accounts, takes each post's link card (link, headline, subhead, image), resolves short links by asking only the shortener, canonicalises the URL, keeps only URLs on the outlet's own domains, and stores one news item per story. Publisher sites are never contacted. Posts without a link card are skipped; the image is displayed from Bluesky's image address and never copied; post deletions are not handled; empty subheads stay empty. Every post that shared a story is recorded with its engagement counts. The catalogue lists each source's Bluesky accounts with proof they are official. The spec must say exactly what is retired, kept and switched off, what happens to existing feeds, items and queue rows, and what contract changes are needed (requested through the coordinator; this feature must not edit the contract itself). The reader's-own-follows feature is unchanged and out of scope. No UI. Tests use saved fixtures, never live services."

## Background: why this replaces what is already built

The first real ingest on dev (Dec 9) showed the feed and sitemap poller blocked or timing out at Chicago Tribune and Miami Herald, and the Open Graph enricher blocked at NYT, Bloomberg, WaPo and Star Tribune. Chris does not want to keep requesting pages from sites that block us.

The spike measured the alternative on the same day, over 7 days of posts from 30 accounts:

- 24 of the 25 seed outlets have an official account (proved by a domain handle, or by Bluesky's verification badge for Tampa Bay Times). Newsday's account has never posted.
- Every one of 5,088 link cards carried a real headline, 92% carried a subhead, and 99.8% carried an image. None was a bot page or a site name.
- All 3,546 short links resolved by asking only the link shortener.
- The outlets share a selection of their stories, not all of them: about 9% of the NYT sitemap, 15% of WSJ, 18% of Bloomberg, and 65 to 100% for most regional papers and magazines. Chris accepted this.
- Reading is free and needs no key.

## Decisions already made by Chris (Dec 9, 2026)

1. Bluesky is the only source of news items for now. A partial share of each outlet's stories is fine.
2. Posts without a link card (photo or video posts with the link only in the text) are skipped.
3. The item's image is shown from Bluesky's image address. The app stores only that address, never a copy of the image.
4. Post deletions are not handled. This is an app built on Bluesky, not a Bluesky client; an item stays when the post that shared it is deleted.
5. Empty subheads (Seattle Times, Inquirer) stay empty. Nothing is fetched to fill them.
6. The Newsday gap is acceptable.
7. The planned feature where readers see Bluesky accounts they follow stays in the plan and is not part of this feature.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - News items arrive from outlets' Bluesky accounts (Priority: P1)

Every 10 minutes a scheduled job looks at what the catalogue's official outlet accounts have posted since the last run. For each post that carries a link card pointing at the outlet's own site, it stores one news item for that story under the outlet's source: the story link, the headline, the subhead when the card has one, and the image address. A reader who follows that source sees the story in the feed the same way as any news item today. No publisher site is contacted at any point.

**Why this priority**: This is the feature. Without it the app has no news items from the outlets whose feeds block us, and no descriptions or images for the outlets whose pages block the enricher.

**Independent Test**: With recorded posts from several outlets served by a fake Bluesky, run the job once against an empty local database and check that the expected items exist with the right link, headline, subhead and image address, and that the fake recorded no request to any publisher host.

**Acceptance Scenarios**:

1. **Given** an active outlet account that posted a link card to a story on the outlet's own domain, **When** the job runs, **Then** one news item exists for that source with the canonical story link, the card's headline, the card's subhead and the card's image address, and its feed time is the time of the post.
2. **Given** a post whose card link is a short link (for example bit.ly or nyti.ms), **When** the job runs, **Then** the item's link is the publisher's story address, found by asking only the shortener, and no request went to the publisher.
3. **Given** a post with a photo or video and the link only in the text, **When** the job runs, **Then** no item is created and the post is counted as skipped for "no link card".
4. **Given** a repost of another account's post, a post with no link, or a card whose link is not on the outlet's domains, **When** the job runs, **Then** no item is created and the post is counted as skipped with its reason.
5. **Given** a card with an empty subhead, **When** the job runs, **Then** the item is stored with no description and nothing is fetched to fill it.
6. **Given** the job ran 10 minutes ago, **When** it runs again, **Then** it handles only posts made since then and creates no duplicate items.
7. **Given** one account cannot be read (suspended, renamed, or Bluesky returns an error for it), **When** the job runs, **Then** the other accounts are still handled, the failure is recorded against that account, and the job ends successfully.

---

### User Story 2 - One item per story, however often it is shared (Priority: P1)

Outlets share the same story many times (Chicago Tribune re-shared 247 links in a week), and an outlet's second account (NYT Opinion, Post Opinions, Bloomberg Opinion, Star Tribune Sports) can share a story the main account also shared. The reader must see each story once. Every post that shared the story is still recorded against the item, and when a later post carries a changed headline, subhead or image, the item takes the newest card's values (64 of 673 re-shared stories changed headline in the spike).

**Why this priority**: Without it the feed fills with repeats, which is worse than the gaps this feature closes.

**Independent Test**: Feed the job three recorded posts of the same story (two from one account, one from the outlet's second account, the last with a different headline, each through a different short link) and check there is one item, three recorded posts, the newest headline, and the feed time of the first post.

**Acceptance Scenarios**:

1. **Given** an item already exists for a story, **When** the same account shares the same story again, **Then** no second item is created and the new post is recorded against the existing item.
2. **Given** two accounts of the same source share the same story, **When** the job runs, **Then** there is one item and both posts are recorded against it.
3. **Given** a later post's card has a different headline, subhead or image, **When** the job runs, **Then** the item shows the newest card's values, and its feed time and position in the feed do not change.
4. **Given** two links that differ only by tracking parameters, a `www.` prefix, letter case of the host, a fragment or a trailing slash, **When** the job runs, **Then** they are treated as the same story.
5. **Given** the same story is shared by accounts of two different sources, **When** the job runs, **Then** each source has its own item, as today.

---

### User Story 3 - The catalogue lists official accounts, with proof (Priority: P1)

Chris manages which Bluesky accounts feed each source with the existing local admin tool and the reviewed seed file. Each account entry records its handle, its permanent account identifier, and why we believe it is official: the handle is the outlet's own domain, or Bluesky has verified the account. The tool checks an account before adding it, and a verify command re-checks every listed account. If a handle later points to a different account, ingest for that account stops and the problem is reported, so a hijacked or reassigned handle cannot put stories under an outlet's name.

**Why this priority**: The job has nothing to read without the account list, and a wrong account would publish someone else's links as the outlet's.

**Independent Test**: Against a fake Bluesky, import a seed file with one domain-handle account, one verified non-domain account and one account that fails the check; confirm the first two are stored with identifier and evidence, the third is rejected with the reason, and that changing the fake's answer for a handle makes verify report it and ingest skip it.

**Acceptance Scenarios**:

1. **Given** a handle that is the source's own domain (or a subdomain of it) and resolves to an account that names the same handle back, **When** Chris adds it, **Then** it is stored with its identifier and the evidence "domain handle" and a check date.
2. **Given** a handle that is not on the source's domain but carries a valid Bluesky verification, **When** Chris adds it, **Then** it is stored with the evidence "Bluesky verified" and a check date.
3. **Given** a handle with neither proof, **When** Chris adds it, **Then** the tool refuses unless he passes an explicit override with a written reason, which is stored as the evidence.
4. **Given** a listed handle now resolves to a different identifier than the stored one, **When** verify or the job runs, **Then** the account is reported as changed, the job does not ingest from it, and nothing is ingested from the new identifier until Chris re-confirms it.
5. **Given** the seed file, **When** it is imported twice, **Then** the second import changes nothing, as with feeds today.
6. **Given** the reviewed seed file, **When** Chris reads it, **Then** it lists the official accounts for the 22 usable outlets from the spike (including the four second accounts and Tampa Bay Times at `tampabaytimes.bsky.social`), and records why Newsday, Barron's and the Atlanta Journal-Constitution have no active account.

---

### User Story 4 - The old poller and enricher are switched off cleanly (Priority: P2)

When this feature is deployed, the scheduled jobs stop requesting publisher feeds, sitemaps and article pages. Chris can see in the deployment definition and the catalogue that nothing still polls a publisher, and the dev database is left in a known state rather than a mix of old and new items.

**Why this priority**: The reason for the change is to stop hitting sites that block us. It comes after the new ingest works, so the app is never left with no news source.

**Independent Test**: After the switch-over steps run on a local database seeded like dev (old feeds, old items, queue rows), check that no feed or sitemap entry is active, no enrichment entry is pending, the deployment definition has one news job per environment that runs the new ingest and no enrichment job, and a run of the job makes no request to a publisher host.

**Acceptance Scenarios**:

1. **Given** the catalogue has RSS, Atom and sitemap feeds, **When** the switch-over runs, **Then** every one is inactive and kept (not deleted), and the seed file marks them inactive so a later import does not turn them back on.
2. **Given** the deployment definition, **When** this feature merges, **Then** each environment has one scheduled news job that runs the Bluesky ingest every 10 minutes, and the enrichment jobs are removed.
3. **Given** items already ingested from feeds and sitemaps on dev, and their enrichment queue entries, **When** the switch-over runs with Chris's confirmation, **Then** those items and their queue entries are removed and the count removed is reported (see Assumptions for why).
4. **Given** the switch-over was already run, **When** it runs again, **Then** it changes nothing.

---

### User Story 5 - Engagement counts are kept for each post (Priority: P3)

For every recorded post the system keeps how many likes, reposts, replies and quotes it had when last checked, and refreshes those numbers while the post is recent. Nothing in the app uses them yet. They are kept so that a later feature could offer sorting by engagement without a second rebuild.

**Why this priority**: It is free to collect now and expensive to backfill later, but nothing depends on it today.

**Independent Test**: With a fake Bluesky that returns changing counts, run the job twice and check each recent post's stored counts and "last refreshed" time match the second answer, and that posts older than the refresh window were not asked about.

**Acceptance Scenarios**:

1. **Given** a newly recorded post, **When** the job finishes, **Then** its like, repost, reply and quote counts and the time they were read are stored.
2. **Given** a recorded post younger than the refresh window, **When** a later run happens, **Then** its counts are refreshed at least once an hour.
3. **Given** a recorded post older than the refresh window, **When** the job runs, **Then** its counts are left as they are.
4. **Given** the feed a reader sees, **When** counts change, **Then** the order of the feed does not change (newest first, no ranking).
5. **Given** a refresh fails or runs out of time, **When** the job ends, **Then** item ingest is unaffected and the refresh resumes on the next run.

---

### User Story 6 - Run one ingest by hand (Priority: P3)

Chris can run one pass by hand against the dev database, for all accounts or a few named sources, with a dry-run mode that reports what would be stored without writing. This replaces the existing "run one real ingest by hand" procedure.

**Why this priority**: It is how Chris verifies the change on dev before trusting the schedule; the scheduled job does not depend on it.

**Independent Test**: Run the command in dry-run mode for two named sources against a fake Bluesky and check it prints per-account counts (posts seen, items new, items updated, skipped by reason) and writes nothing.

**Acceptance Scenarios**:

1. **Given** two source slugs on the command line, **When** Chris runs a pass, **Then** only those sources' accounts are read.
2. **Given** dry-run mode, **When** the pass ends, **Then** the report shows what would have been stored and the database is unchanged, including the saved reading position.
3. **Given** a normal run, **When** it ends, **Then** the report lists, per account, posts seen, items created, items updated, and posts skipped by reason.

---

### Edge Cases

- **First run, or a long outage**: there is no saved position, or it is too old for the stream to honour. The job reads each account's recent posts directly, going back a fixed window (24 hours by default), then carries on normally. Posts older than the window are not backfilled.
- **The live stream is unavailable**: the job reads each account's recent posts directly instead, and the run still succeeds. Whichever way posts are read, the stored result is the same.
- **A run overlaps the next one**: two runs never create duplicate items or duplicate post records, and the saved position never moves backwards.
- **Unknown link shortener**: a card link that is neither on the outlet's domains nor on the known shortener list is not followed. The post is skipped as "off-domain" and the host is reported, so the list can be extended deliberately.
- **Short link fails or loops**: the shortener times out, errors, or redirects more than a small number of times. The post is left for retry on later runs for a limited period, then skipped as "unresolved link".
- **Short link leads off-domain** (Miami Herald's shopping partner, YouTube, a mailing-list page): skipped as "off-domain". The off-domain page is never requested.
- **A shortener redirects through a second shortener** (visitlink.me does): followed, up to the hop limit, as long as each hop is a known shortener.
- **Card with an empty headline, or a link that is not a web address**: skipped as "invalid card".
- **Subhead identical to the headline**: stored with no description.
- **Subhead longer than the contract's limit**: cut at a word boundary within the limit.
- **Card with no image**: the item has no image.
- **A quote post**: handled only if it carries its own link card; the quoted post is ignored.
- **A reply by the outlet to its own post** (threads): treated like any other post by the account.
- **The same story under two sources that share a domain** (NYT and The Athletic are both on nytimes.com): each source keeps its own item; a link is accepted for whichever source's account shared it.
- **Outlet's story link on a subdomain** (cooking.nytimes.com, varsity.startribune.com): accepted as the outlet's own domain.
- **A post is deleted after ingest**: nothing happens to the item or the post record (decision 4). A count refresh that no longer finds the post leaves the last known counts.
- **Bluesky asks us to slow down**: the job backs off as asked, stops early if needed, and resumes from the saved position next run.
- **An account posts more between two runs than one request returns**: the job keeps reading until it reaches the saved position or the backfill window.
- **Bluesky's image address stops working for an item**: the item keeps its stored address; showing a placeholder is the client's concern in a later UI feature.
- **An outlet's account goes quiet or changes how it posts** (Houston Chronicle moved to photo posts on Dec 9): nothing breaks. The per-account report shows posts seen, items created and the last item time, so Chris can see it.

## Requirements *(mandatory)*

### Functional Requirements

#### Reading posts

- **FR-001**: The system MUST provide an ingest pass that reads the posts made by every active catalogue account since the previous pass, stores the results and exits. It MUST run as a scheduled job every 10 minutes in the dev and prod environments.
- **FR-002**: The pass MUST read only from Bluesky's public, keyless services. It MUST NOT need or store any Bluesky credential, and MUST NOT sign in as any account.
- **FR-003**: The pass MUST keep a saved reading position so that each run handles only what is new, MUST never move that position backwards, and MUST fall back to reading each account's recent posts directly when the saved position is missing, too old or the stream is unavailable. Both ways of reading MUST produce the same stored result for the same posts.
- **FR-004**: On a first run or after an outage, the pass MUST go back a fixed window (default 24 hours, configurable) and no further.
- **FR-005**: The pass MUST stop taking new work after 7 minutes and exit cleanly, leaving the rest for the next run, as the current scheduler does.
- **FR-006**: A failure reading one account MUST NOT stop the others and MUST NOT make the job exit with failure. It MUST be recorded against the account with a failure count, and the account MUST be retried with backoff. Only an unexpected crash exits with failure.
- **FR-007**: Requests to Bluesky MUST carry the app's identifiable user agent and contact address, MUST honour "slow down" responses and retry-after times, and MUST have a time limit and a response size cap.

#### Which posts become items

- **FR-008**: A post MUST become (or update) an item only when all of these hold: it was written by the listed account itself (not a repost of another account); it carries a link card; the card has a non-empty headline; and the card's link, after resolution, is a web address on the source's own domain or a subdomain of it.
- **FR-009**: Every other post MUST be skipped and counted under exactly one reason: repost, no link, no link card, invalid card, off-domain, or unresolved link. Skipped posts MUST NOT be stored, except that a post waiting for a short-link retry may be remembered until it resolves or expires.
- **FR-010**: The system MUST NOT use the post's text as a headline and MUST NOT fetch a link preview from anywhere to fill a missing card, headline, subhead or image.

#### Links

- **FR-011**: When a card's link is on a known link-shortener host, the system MUST find the destination by asking the shortener only, reading where it redirects, and stopping at the first address that is not a known shortener. It MUST NOT request that final address.
- **FR-012**: The system MUST NOT make any request to a publisher's site, feed, sitemap or article page, in this pass or anywhere else in the news pipeline. Tests MUST prove this by recording every outgoing request.
- **FR-013**: The known shortener list MUST be an explicit, reviewed list that starts with the hosts seen in the spike (bit.ly, nyti.ms, on.wsj.com, bloom.bg, wapo.st, trib.al, buff.ly, theatln.tc, visitlink.me and its outlet subdomains, mrf.lu, chicagotrib.net). A host not on the list MUST NOT be followed.
- **FR-014**: Shortener requests MUST be polite: identifiable user agent, a time limit, a limit of 5 redirects, spacing between requests to the same host, and no cookies or credentials. A short link that has been resolved once MUST NOT be requested again.
- **FR-015**: The system MUST reduce every story link to one canonical form before comparing or storing it: secure web address, lower-case host without a leading `www.`, no query string, no fragment, no trailing slash. The canonical link is both the item's link and its identity within the source.
- **FR-016**: A short link that cannot be resolved MUST be retried on later runs for up to 24 hours and then skipped as unresolved.

#### Items

- **FR-017**: Each accepted post MUST produce exactly one news item per source and canonical link, with: the canonical link; the headline from the card; the subhead from the card as the description (empty when the card has none or when it equals the headline; cut at a word boundary to the contract's limit); the image address on Bluesky's image service when the card has an image; no publish time (Bluesky does not say when the story was published); and a feed time equal to the time of the first post that shared it.
- **FR-018**: The system MUST store only the image's address. It MUST NOT download, copy or re-host the image.
- **FR-019**: When a later post shares a story that already has an item, the system MUST record the post, MUST replace the item's headline, description and image with the newest card's non-empty values, and MUST NOT change the item's feed time, first-seen time or identity.
- **FR-020**: Storing MUST be repeatable: handling the same post twice, in the same run, a later run or two overlapping runs, MUST NOT create a second item or a second post record.
- **FR-021**: Items created by this feature MUST be ordinary news items: they appear in a reader's feed under the same rules as today (the reader follows the source), newest first by feed time, with no ranking.
- **FR-022**: The system MUST NOT store publisher article text. It stores the card's headline, subhead and image address, the story link, and the post's own short text.

#### Posts and engagement

- **FR-023**: For every accepted post the system MUST record: the post's permanent address on Bluesky, the account that made it, the item it shared, the time it was posted, and its text.
- **FR-024**: For every recorded post the system MUST store the like, repost, reply and quote counts and the time they were last read. Counts MUST be read when the post is first recorded and refreshed at least once an hour while the post is younger than the refresh window (default 48 hours, configurable).
- **FR-025**: Count refreshes MUST be batched, MUST run after item ingest within the same time budget, and MUST NOT delay or fail item ingest.
- **FR-026**: Engagement counts MUST NOT affect the order or content of any reader's feed in this feature.
- **FR-027**: The system MUST NOT act on post deletions: a deleted post removes neither its record nor its item.

#### Catalogue: accounts

- **FR-028**: The catalogue MUST hold, for each source, zero or more Bluesky accounts, each with: handle, permanent account identifier, active flag, evidence that it is official (domain handle, Bluesky verified, or a written override), the date it was last checked, and its reading health (last success, last item time, consecutive failures).
- **FR-029**: Before adding an account, the admin tool MUST confirm that the handle resolves to an account identifier and that the account names the same handle back. It MUST accept the account when the handle is the source's domain or a subdomain of it, or when Bluesky's verification of the account is valid. Otherwise it MUST refuse unless given an explicit override with a reason.
- **FR-030**: The admin tool MUST add, list, inspect (with reading health), deactivate, reactivate and remove a source's accounts, under the same rules as feeds today (all-or-nothing writes, no duplicates, confirmation before removal).
- **FR-031**: The admin tool's verify command MUST re-check every listed account and report any whose handle no longer resolves, resolves to a different identifier, or has lost its evidence. An option writes the new check date to the seed file.
- **FR-032**: The ingest pass MUST identify accounts by their permanent identifier, never by handle alone. When a handle resolves to a different identifier than the stored one, the pass MUST skip that account, record the problem in the pipeline error log, and keep skipping until the catalogue is corrected. Handles MUST be re-checked at least once a day.
- **FR-033**: The seed file MUST list accounts per source in the same reviewed, version-controlled way as feeds: import is idempotent, never deletes entries absent from the file, never overwrites reading health, and validates the whole file before writing anything; export followed by import changes nothing.
- **FR-034**: The seed file MUST list these accounts as active, each with dated evidence: nytimes.com and nytopinion.nytimes.com (New York Times); theathletic.com; wsj.com; washingtonpost.com and postopinions.bsky.social; bloomberg.com and opinion.bloomberg.com; theatlantic.com; vanityfair.com; foreignpolicy.com; houstonchronicle.com; startribune.com and stribsports.startribune.com; latimes.com; newyorker.com; businessinsider.com; wired.com; seattletimes.com; inquirer.com; miamiherald.com; chicagotribune.com; bostonglobe.com; sfchronicle.com; dallasnews.com; tampabaytimes.bsky.social. It MUST record, as notes and without an active account, why Newsday (account has never posted), Barron's and the Atlanta Journal-Constitution (accounts only repost others) have none. Each entry MUST be re-verified when the feature is built, not copied from the spike.

#### What is retired, kept and switched off

- **FR-035**: The scheduled news job in each environment MUST run the Bluesky ingest pass instead of the feed and sitemap pass. The scheduled enrichment jobs MUST be removed from the deployment definition in both environments. The Gmail newsletter job is untouched.
- **FR-036**: The feed and sitemap fetchers (feature 010) and the Open Graph enrichment worker (feature 012) MUST no longer be run by any scheduled job or by the manual-run command. Their code and tests MUST stay in the repo, unchanged and still passing, so the decision can be reversed (see Assumptions).
- **FR-037**: The scheduler (feature 014) MUST keep its role as the entry point for scheduled and manual news runs, with its subset selection, dry-run, time budget and run report, now driving the Bluesky ingest. Its enrichment entry point and its "queue enrichment for new items" step MUST no longer run for news items.
- **FR-038**: Every existing RSS, Atom and sitemap feed in the catalogue MUST be made inactive, not deleted, by a repeatable switch-over step, and the seed file MUST mark them inactive with the reason and date, so that importing the seed never re-activates them.
- **FR-039**: News items previously ingested from feeds and sitemaps, and all their enrichment queue entries and reader read-marks, MUST be removed from an environment by an explicit, repeatable switch-over command that reports what it will remove and requires confirmation. It MUST NOT touch newsletter items, sources, feeds or accounts. It is run by Chris on dev; no agent runs it against a hosted database.
- **FR-040**: The worker framework (feature 009) MUST stay in use for run records, the pipeline error log, the time budget and politeness. This feature MUST record each pass as a run of the news service with posts seen and items written, and each account's outcome.
- **FR-041**: The manual setup guide's "run one real ingest by hand" section, the required-variable list and the example environment files MUST be rewritten for the new pass. Documents that describe news ingest as feed polling plus enrichment (the implementation plan and the feasibility notes, which live outside the repo) MUST be listed in the pull request so Chris or the coordinator can update them.
- **FR-042**: No new secret is needed. The pass MUST use the existing database address, secret key and contact-address variables, and any new setting MUST have a safe default and be documented by name only.

#### Contract

- **FR-043**: This feature MUST NOT edit the shared data contract, the database migrations or the worker-core interfaces. It MUST request the following from the coordinator as a contract-update feature, and code against fixtures of these shapes until that merges:
  - a place in the catalogue for a source's Bluesky accounts with the fields in FR-028, unique per account identifier;
  - a record of posts per news item with the fields in FR-023 and FR-024, unique per post address;
  - a way to store a news item so that a repeat of the same source and link updates headline, description and image and leaves feed time and first-seen time alone (today's insert ignores repeats);
  - a saved reading position for the pass, and a place to remember short links awaiting retry and short links already resolved;
  - a way to tell items made by this feature from items made by the old feeds, for the switch-over in FR-039 (for example the item's link to the feed that produced it, which new items do not have);
  - confirmation that a news item may have no publish time and an image address on Bluesky's image host (both already allowed by the contract as written).
- **FR-044**: The contract request MUST NOT change the shapes used by the reader's-own-follows feature (Bluesky items, Bluesky accounts and follows per reader).

#### Tests

- **FR-045**: Every part MUST be tested against saved fixtures and local fakes, never live services. The fixtures MUST be recorded from real posts and include at least: a plain link card; each shortener on the list, including the two-hop case; a card with no subhead; a card with no image; a photo post with the link in the text; a video post; a repost; a quote post with and without its own card; an off-domain card; a re-share with a changed headline; the same story from two accounts of one source; and a "slow down" response.
- **FR-046**: A test MUST fail if any request in a pass goes to a host other than Bluesky's services, the known shorteners and the database.

### Key Entities *(include if feature involves data)*

- **Source**: a news outlet, as today (name, domain, paywalled flag). Unchanged. A source now gets its items from its Bluesky accounts.
- **Source account** (new): one official Bluesky account of a source. Handle, permanent identifier, active flag, evidence of being official, last checked date, reading health. A source can have several; an account belongs to one source.
- **Feed**: an RSS, Atom or sitemap address of a source, as today. Kept, all inactive after the switch-over.
- **News item**: one story of one source, as today. Identity is the source plus the canonical story link. Headline, description and image now come from the newest link card; publish time is empty; feed time is the first share.
- **Item post** (new): one Bluesky post that shared a news item. Post address, account, item, posted time, text, like/repost/reply/quote counts, counts-read time. An item has one or more.
- **Reading position** (new): where the pass got to, so the next run continues from there.
- **Short link** (new): a shortener address and what it resolved to, or that it is awaiting retry.
- **Enrichment queue entry**: as today. No longer created for news items; existing entries are removed with the old items.
- **Run and account outcome**: the existing run record and per-target outcome, now written per account.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A story an outlet shares with a link card appears as an item within 15 minutes of the post, for at least 95% of such posts over a day on dev.
- **SC-002**: Over a day of real posts on dev, at least 95% of link-card posts whose link is on the outlet's own domain become or update an item; the rest are accounted for by a recorded skip reason.
- **SC-003**: 100% of items created have a headline; at least 85% have a description and at least 95% have an image across all sources (the spike measured 92% and 99.8% on cards).
- **SC-004**: Zero requests to any publisher host from the news pipeline, shown by the request-recording test and by a day of dev run logs.
- **SC-005**: A story shared any number of times by any of a source's accounts appears once in the feed: zero duplicate items per source and link after a week on dev.
- **SC-006**: A normal 10-minute pass over all active accounts finishes in under 2 minutes, and a first run with the 24-hour backfill finishes within the 7-minute budget or completes over consecutive runs without losing posts.
- **SC-007**: Running the service costs under $2 a month per environment in scheduled-job time, with no paid data source.
- **SC-008**: All 26 seed accounts pass verification on the day the feature is marked ready, and a deliberately changed handle is caught by verify and skipped by the pass in tests.
- **SC-009**: After the switch-over on dev, no feed is active, no enrichment entry is pending, and the news job has not requested a feed, sitemap or article page for 24 hours.
- **SC-010**: Chris can run one pass by hand for named sources and read, per account, how many posts were seen, how many items were created or updated, and why the rest were skipped.

## Assumptions

**Open points with a default chosen here. Chris can overturn any of them when he reviews this spec:**

- **Old poller and enricher code stays in the repo, switched off** (FR-036). Chris said Bluesky is the source "for now", so keeping the code and its tests costs little and makes a return possible. The alternative is to delete features 010 and 012's code in this feature.
- **Old feed and sitemap items on dev are deleted at switch-over** (FR-039). About 3,400 items from the Dec 9 test ingest are on dev; most have no description or image because enrichment was suspended, and their links were normalised by slightly different rules, so the same story could appear twice. Dev has no real readers yet. Prod has no items. The alternative is to keep them.
- **Newsday, Barron's and the Atlanta Journal-Constitution stay in the catalogue as sources with no active account**, so they simply have no items. Chris accepted the Newsday gap; the other two are the same situation (their accounts post no links of their own).
- **Second accounts are included** (NYT Opinion, Post Opinions, Bloomberg Opinion, Star Tribune Sports), because they share the outlet's own stories and overlap little with the main accounts.
- **Engagement counts are collected now** (User Story 5) although nothing shows them, because Chris named engagement as a reason for the change.

**Other assumptions:**

- The contract-update feature in FR-043 is specified, approved and merged before this feature's storage code can be finished. The coordinator assigns its number. This feature's spec can be approved first.
- The live stream of posts that the spike used may change; Bluesky describes it as not formally part of its protocol. That is why reading accounts directly is a required fallback (FR-003) and not an optimisation.
- Bluesky publishes no numeric limit for its public reading service and calls its limits generous. A full pass is about 30 requests plus about 40 for count refreshes, far below any limit seen.
- Bluesky's terms neither allow nor forbid showing its image addresses in another app (checked Dec 9). Chris chose to show them directly for now. If that changes, switching to stored copies is a separate feature.
- Bluesky's developer guidelines say services must have a way to delete content a user asks to have deleted. Chris decided this does not apply to an app that links to outlets' public posts (decision 4). If Bluesky or an outlet asks for removal, Chris removes the item by hand.
- The image address works in the client without sign-in. Allowing that image host in the client's security settings belongs to the UI feature that shows items.
- Items have no publish time, so anything in the client that shows "published at" uses the feed time for these items. That is a UI concern for a later feature.
- Readers follow sources exactly as today; nothing about reader settings or the per-reader feed rules changes.
- The reader's-own-follows feature will read Bluesky posts too. Sharing the reading code with it is desirable but not required here.
- The 10-minute schedule, 7-minute budget and scheduled-job hosting from feature 014 stay as they are.
- Prod is not yet configured (its jobs fail on missing settings today). This feature defines the prod job but does not set prod up.
- The spike's measurements are from one day and one week. Outlets change how they post (Houston Chronicle did on Dec 9), so per-account reporting matters more than fixed expectations.
