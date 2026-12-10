# Feature Specification: Bluesky news ingest

**Feature Branch**: `018-bluesky-news-ingest`

**Created**: 2026-12-09

**Status**: Draft

**UI impact**: none

**Input**: User description: "Bluesky news ingest: rebuild the news feed ingest around each outlet's official Bluesky account, replacing the RSS/sitemap poller and the Open Graph enricher as the way news items get into the app (Chris's decision, Dec 9 2026, after the spike in project files research/bluesky-spike-dec9 and report https://claude.ai/artifact/2wP1itmBA9iNRLvAwAAHPs). A scheduled job (every 10 minutes, dev and prod) reads new posts from the catalogue's official outlet Bluesky accounts, takes each post's link card (link, headline, subhead, image), resolves short links by asking only the shortener, canonicalises the URL, keeps only URLs on the outlet's own domains, and stores one news item per story. Publisher sites are never contacted. Posts without a link card are skipped; the image is displayed from Bluesky's image address and never copied; post deletions are not handled; empty subheads stay empty. Every post that shared a story is recorded with its engagement counts. The catalogue lists each source's Bluesky accounts with proof they are official. The spec must say exactly what is retired, kept and switched off, what happens to existing feeds, items and queue rows, and what contract changes are needed (requested through the coordinator; this feature must not edit the contract itself). The reader's-own-follows feature is unchanged and out of scope. No UI. Tests use saved fixtures, never live services."

## Background: why this replaces what is already built

The first real ingest on dev (Dec 9) showed the feed and sitemap poller blocked or timing out at Chicago Tribune and Miami Herald, and the Open Graph enricher blocked at NYT, Bloomberg, WaPo and Star Tribune. Chris does not want to keep requesting pages from sites that block us.

The spike measured the alternative on the same day, over 7 days of posts from 30 accounts:

- 24 of the 25 outlets checked have an official account, proved by a domain handle or by Bluesky's verification badge.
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
6. The old poller and enricher are dropped completely. All of their code is removed from the repo, not just switched off.
7. All data stored by the old version is deleted from the database: old news items, feeds, enrichment queue entries and their run records.
8. The catalogue starts with a very small list of accounts. Which outlets do or do not have a usable account is not this feature's concern; Chris adds and removes accounts later.
9. The list of accounts the news feed ingests stays a database table, as the list of feeds was, so Chris can add and remove accounts quickly.
10. Like, repost, reply and quote counts are collected and stored now, although nothing displays them.
11. The planned feature where readers see Bluesky accounts they follow stays in the plan and is not part of this feature.

## Clarifications

### Session 2026-12-09

Answered unattended by the thread, taking the recommended option each time, grounded in Chris's Dec 9 decisions above and the spike's measurements. Chris asked for the Spec Kit process to run through to implementation and reviews the pull request at the end; he can overturn any of these.

- Q: Does a reply by an outlet's account become an item when it carries a link card? → A: Only a reply to the account's own post (a thread). A reply to anyone else is skipped under the reason "reply", because the spike's measurements excluded replies and a reply to a reader is conversation, not a story share.
- Q: Are engagement counts stored per post only, or also as a total on the item? → A: Per post only. A story's total is the sum of its posts' counts, worked out by whichever later feature needs it; nothing is stored on the item.
- Q: Are skipped posts stored individually? → A: No. Each pass stores only the number skipped per reason, per account, in its run record and report. The one exception is a post waiting for a short-link retry.
- Q: How does Chris learn that an account has stopped working? → A: Every failed read raises the account's consecutive-failure count, shown by the admin tool's list. At 6 consecutive failures (about an hour) one entry goes to the pipeline error log, and not again until the account has succeeded once. A handle that changed identity is logged at once.
- Q: Which time is an item's feed time when a post's own timestamp is wrong (posts state their own time)? → A: The post's stated time, unless it is in the future or more than 24 hours before the pass first saw the post; in those cases the time the pass first saw it. Feed time is never later than the moment the item is stored.

Decided by Chris and during planning on the same day:

- Q: Do the database and contract changes go through separate contract-update pull requests, or into this pull request? → A: Chris chose "Let PR 31 edit the contract once" (decision card, 4:30 PM ET): this pull request makes them itself, with a one-off exception for this branch in the contract guard. FR-039, FR-040, FR-044 and the Assumptions were rewritten to match.
- Q: Is Bluesky's live stream used to read posts, with direct reading as the fallback (the first wording of FR-003)? → A: No. Planning found that reading each account directly returns the card, image address and counts in one answer, while the stream returns neither image address nor counts and is slower for a small list. The pass reads accounts directly only (plan research R1). FR-003, the edge cases and the read-point entity were rewritten to match. Chris can overturn this.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - News items arrive from outlets' Bluesky accounts (Priority: P1)

Every 10 minutes a scheduled job looks at what the catalogue's official outlet accounts have posted since the last run. For each post that carries a link card pointing at the outlet's own site, it stores one news item for that story under the outlet's source: the story link, the headline, the subhead when the card has one, and the image address. A reader who follows that source sees the story in the feed the same way as any news item today. No publisher site is contacted at any point.

**Why this priority**: This is the feature. Without it the app has no news items from the outlets whose feeds block us, and no descriptions or images for the outlets whose pages block the enricher.

**Independent Test**: With recorded posts from several outlets served by a fake Bluesky, run the job once against an empty local database and check that the expected items exist with the right link, headline, subhead and image address, and that the fake recorded no request to any publisher host.

**Acceptance Scenarios**:

1. **Given** an active outlet account that posted a link card to a story on the outlet's own domain, **When** the job runs, **Then** one news item exists for that source with the canonical story link, the card's headline, the card's subhead and the card's image address, and its feed time is the time of the post.
2. **Given** a post whose card link is a short link (for example bit.ly or nyti.ms), **When** the job runs, **Then** the item's link is the publisher's story address, found by asking only the shortener, and no request went to the publisher.
3. **Given** a post with a photo or video and the link only in the text, **When** the job runs, **Then** no item is created and the post is counted as skipped for "no link card".
4. **Given** a repost of another account's post, a reply to another account, a post with no link, or a card whose link is not on the outlet's domains, **When** the job runs, **Then** no item is created and the post is counted as skipped with its reason.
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

### User Story 3 - Chris adds and removes accounts quickly (Priority: P1)

The list of Bluesky accounts the news feed ingests is a database table, the same pattern as the list of feeds before it. Chris adds an account to a source, or removes one, with one command of the existing local admin tool, and the next scheduled run picks the change up with no deploy. The list starts very small and is expected to change often. When adding an account the tool shows why the account looks official (the handle is the outlet's own domain, or Bluesky has verified it) or warns that it found neither, and records the account's permanent identifier, so a handle that is later reassigned cannot put someone else's links under an outlet's name.

**Why this priority**: The job has nothing to read without the list, and Chris asked for adding and removing accounts to stay quick.

**Independent Test**: Against a fake Bluesky and a local database, add a source with one account, run a pass and see its items; add a second account and remove the first, run again, and see that only the second is read. Then change the fake's answer for the handle and check the pass skips the account and reports it.

**Acceptance Scenarios**:

1. **Given** a handle and a source, **When** Chris adds the account, **Then** it is stored with its permanent identifier, active, and the next pass reads it without any deploy or restart.
2. **Given** a source that does not exist yet, **When** Chris adds an account with the source's name, domain and paywalled flag, **Then** the source and the account are created together, or neither is.
3. **Given** a handle that is the source's domain (or a subdomain of it), or one Bluesky has verified, **When** Chris adds it, **Then** the tool says which proof it found and stores it with the check date.
4. **Given** a handle with neither proof, **When** Chris adds it, **Then** the tool warns and asks him to confirm; if he confirms, the account is stored marked "unverified".
5. **Given** a handle that does not resolve to an account, **When** Chris adds it, **Then** the tool refuses and says why.
6. **Given** a listed account, **When** Chris deactivates or removes it, **Then** the next pass does not read it. Deactivating keeps the account and its items; removing the account keeps the items already stored.
7. **Given** a listed handle now resolves to a different identifier than the stored one, **When** the pass or the tool's check runs, **Then** the account is reported as changed, nothing is ingested from it, and nothing is ingested from the new identifier until Chris re-adds it.
8. **Given** the seed file, **When** it is imported twice, **Then** the second import changes nothing.

---

### User Story 4 - The old version is removed completely (Priority: P1)

When this feature is done, nothing of the feed and sitemap poller or the Open Graph enricher remains: not their code, not their scheduled jobs, not their settings, not their tables, and not the data they stored. The repo and the database describe one way news gets in, and nothing can request a publisher's feed, sitemap or article page because the code that did so no longer exists.

**Why this priority**: Chris decided the old version goes entirely. Leaving it half in place would keep two pipelines to maintain and old items mixed with new ones.

**Independent Test**: On the finished branch, search the repo for the old packages, commands, job names and settings and find none outside the historical spec folders; apply the database changes to a local database loaded with old-version data and check the old tables and rows are gone while newsletter data, readers and their settings are intact; run all checks and see them pass.

**Acceptance Scenarios**:

1. **Given** the finished branch, **When** the repo is searched, **Then** the news fetchers package, the enrichment worker package, the scheduler's feed-ingest, enqueue and enrichment code, the admin tool's feed commands and feed validation, and their tests and fixtures are gone, and no remaining code imports them.
2. **Given** the deployment definition, **When** this feature merges, **Then** each environment has one scheduled news job that runs the Bluesky ingest every 10 minutes, and no enrichment job exists.
3. **Given** a database holding old-version data, **When** the database changes are applied, **Then** every news item, feed, feed run record and enrichment queue entry from the old version is deleted, along with reader read-marks for those items, and the parts of the data contract that only the old version used are removed.
4. **Given** the same database, **When** the changes are applied, **Then** newsletter items and bodies, readers, reader settings, Gmail connections and the per-reader Bluesky follow tables are untouched.
5. **Given** the old source list (25 outlets seeded for feeds), **When** the changes are applied, **Then** it is cleared too, and the catalogue holds only the sources in the new small starting list (see Assumptions).
6. **Given** the removed packages had coverage floors, workspace entries, required-variable entries and documentation, **When** the feature is done, **Then** those entries are removed with them and every gate passes without any floor being lowered for code that remains.
7. **Given** the spec folders of the removed features (010, 012 and the replaced parts of 011 and 014), **When** the feature is done, **Then** they stay as history, each with a one-line note at the top saying this feature replaced it.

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
2. **Given** dry-run mode, **When** the pass ends, **Then** the report shows what would have been stored and the database is unchanged, including each account's saved read point.
3. **Given** a normal run, **When** it ends, **Then** the report lists, per account, posts seen, items created, items updated, and posts skipped by reason.

---

### Edge Cases

- **First run, a newly added account, or a long outage**: the account has no saved read point, or it is older than the backfill window. The job goes back a fixed window (24 hours by default) and no further, then carries on normally. Posts older than the window are not backfilled.
- **A run overlaps the next one**: two runs never create duplicate items or duplicate post records, and an account's saved read point never moves backwards.
- **Unknown link shortener**: a card link that is neither on the outlet's domains nor on the known shortener list is not followed. The post is skipped as "off-domain" and the host is reported, so the list can be extended deliberately.
- **Short link fails or loops**: the shortener times out, errors, or redirects more than a small number of times. The post is left for retry on later runs for a limited period, then skipped as "unresolved link".
- **Short link leads off-domain** (Miami Herald's shopping partner, YouTube, a mailing-list page): skipped as "off-domain". The off-domain page is never requested.
- **A shortener redirects through a second shortener** (visitlink.me does): followed, up to the hop limit, as long as each hop is a known shortener.
- **Card with an empty headline, or a link that is not a web address**: skipped as "invalid card".
- **Subhead identical to the headline**: stored with no description.
- **Subhead longer than the contract's limit**: cut at a word boundary within the limit.
- **Card with no image**: the item has no image.
- **A quote post**: handled only if it carries its own link card; the quoted post is ignored.
- **A reply by the outlet to its own post** (threads): treated like any other post by the account. A reply to anyone else is skipped as "reply".
- **A post with a wrong timestamp** (in the future, or more than 24 hours before the pass first saw it): the time the pass first saw it is used.
- **The same story under two sources that share a domain** (NYT and The Athletic are both on nytimes.com): each source keeps its own item; a link is accepted for whichever source's account shared it.
- **Outlet's story link on a subdomain** (cooking.nytimes.com, varsity.startribune.com): accepted as the outlet's own domain.
- **A post is deleted after ingest**: nothing happens to the item or the post record (decision 4). A count refresh that no longer finds the post leaves the last known counts.
- **Bluesky asks us to slow down**: the job backs off as asked, stops early if needed, and resumes from each account's saved read point next run.
- **An account posts more between two runs than one request returns**: the job keeps reading until it reaches the account's saved read point or the backfill window.
- **Bluesky's image address stops working for an item**: the item keeps its stored address; showing a placeholder is the client's concern in a later UI feature.
- **A source has no account, or all its accounts are inactive**: it simply gets no new items.
- **An outlet's account goes quiet or changes how it posts** (Houston Chronicle moved to photo posts on Dec 9): nothing breaks. The per-account report shows posts seen, items created and the last item time, so Chris can see it.

## Requirements *(mandatory)*

### Functional Requirements

#### Reading posts

- **FR-001**: The system MUST provide an ingest pass that reads the posts made by every active catalogue account since the previous pass, stores the results and exits. It MUST run as a scheduled job every 10 minutes in the dev and prod environments.
- **FR-002**: The pass MUST read only from Bluesky's public, keyless services. It MUST NOT need or store any Bluesky credential, and MUST NOT sign in as any account.
- **FR-003**: The pass MUST read each account's own recent posts directly, and MUST keep for each account the point it has read up to, so that each run handles only what is new plus a short overlap. That point MUST never move backwards. A missing point means a first read (FR-004). Posts seen again in the overlap MUST change nothing.
- **FR-004**: On a first run or after an outage, the pass MUST go back a fixed window (default 24 hours, configurable) and no further. The same window applies to an account the first time it is read after being added.
- **FR-005**: The pass MUST stop taking new work after 7 minutes and exit cleanly, leaving the rest for the next run, as the scheduler does today.
- **FR-006**: A failure reading one account MUST NOT stop the others and MUST NOT make the job exit with failure. It MUST be recorded against the account with a consecutive-failure count, and the account MUST be retried with backoff. At 6 consecutive failures one entry MUST be written to the pipeline error log, and not again until the account has succeeded once. Only an unexpected crash exits with failure.
- **FR-007**: Requests to Bluesky MUST carry the app's identifiable user agent and contact address, MUST honour "slow down" responses and retry-after times, and MUST have a time limit and a response size cap.

#### Which posts become items

- **FR-008**: A post MUST become (or update) an item only when all of these hold: it was written by the listed account itself (not a repost of another account); it is not a reply to another account's post (a reply to the account's own post is allowed); it carries a link card; the card has a non-empty headline; and the card's link, after resolution, is a web address on the source's own domain or a subdomain of it.
- **FR-009**: Every other post MUST be skipped and counted under exactly one reason: repost, reply, no link, no link card, invalid card, off-domain, or unresolved link. Skipped posts MUST NOT be stored individually (the pass stores only counts per reason and account in its run record), except that a post waiting for a short-link retry may be remembered until it resolves or expires.
- **FR-010**: The system MUST NOT use the post's text as a headline and MUST NOT fetch a link preview from anywhere to fill a missing card, headline, subhead or image.

#### Links

- **FR-011**: When a card's link is on a known link-shortener host, the system MUST find the destination by asking the shortener only, reading where it redirects, and stopping at the first address that is not a known shortener. It MUST NOT request that final address.
- **FR-012**: The system MUST NOT make any request to a publisher's site, feed, sitemap or article page, in this pass or anywhere else in the news pipeline. Tests MUST prove this by recording every outgoing request.
- **FR-013**: The known shortener list MUST be an explicit, reviewed list that starts with the hosts seen in the spike (bit.ly, nyti.ms, on.wsj.com, bloom.bg, wapo.st, trib.al, buff.ly, theatln.tc, visitlink.me and its outlet subdomains, mrf.lu, chicagotrib.net). A host not on the list MUST NOT be followed.
- **FR-014**: Shortener requests MUST be polite: identifiable user agent, a time limit, a limit of 5 redirects, spacing between requests to the same host, and no cookies or credentials. A short link that has been resolved once MUST NOT be requested again.
- **FR-015**: The system MUST reduce every story link to one canonical form before comparing or storing it: secure web address, lower-case host without a leading `www.`, no query string, no fragment, no trailing slash. The canonical link is both the item's link and its identity within the source.
- **FR-016**: A short link that cannot be resolved MUST be retried on later runs for up to 24 hours and then skipped as unresolved.

#### Items

- **FR-017**: Each accepted post MUST produce exactly one news item per source and canonical link, with: the canonical link; the headline from the card; the subhead from the card as the description (empty when the card has none or when it equals the headline; cut at a word boundary to the contract's limit); the image address on Bluesky's image service when the card has an image; no publish time (Bluesky does not say when the story was published); and a feed time equal to the time of the first post that shared it. A post's time is its stated time, unless that is in the future or more than 24 hours before the pass first saw the post, in which case it is the time the pass first saw it; feed time is never later than the moment the item is stored.
- **FR-018**: The system MUST store only the image's address. It MUST NOT download, copy or re-host the image.
- **FR-019**: When a later post shares a story that already has an item, the system MUST record the post, MUST replace the item's headline, description and image with the newest card's non-empty values, and MUST NOT change the item's feed time, first-seen time or identity.
- **FR-020**: Storing MUST be repeatable: handling the same post twice, in the same run, a later run or two overlapping runs, MUST NOT create a second item or a second post record.
- **FR-021**: Items created by this feature MUST be ordinary news items: they appear in a reader's feed under the same rules as today (the reader follows the source), newest first by feed time, with no ranking.
- **FR-022**: The system MUST NOT store publisher article text. It stores the card's headline, subhead and image address, the story link, and the post's own short text.

#### Posts and engagement

- **FR-023**: For every accepted post the system MUST record: the post's permanent address on Bluesky, the account that made it, the item it shared, the time it was posted, and its text.
- **FR-024**: For every recorded post the system MUST store the like, repost, reply and quote counts and the time they were last read. Counts MUST be read when the post is first recorded and refreshed at least once an hour while the post is younger than the refresh window (default 48 hours, configurable). Counts are stored per post only; no total is stored on the item.
- **FR-025**: Count refreshes MUST be batched, MUST run after item ingest within the same time budget, and MUST NOT delay or fail item ingest.
- **FR-026**: Engagement counts MUST NOT affect the order or content of any reader's feed in this feature.
- **FR-027**: The system MUST NOT act on post deletions: a deleted post removes neither its record nor its item.

#### Catalogue: accounts

- **FR-028**: The accounts the news feed ingests MUST be rows in a database table, read by every pass, so that adding, deactivating or removing a row changes what the next pass reads with no deploy. Each account belongs to one source and has: handle, permanent account identifier, active flag, how it was judged official (domain handle, Bluesky verified, or unverified), the date it was last checked, and its reading health (last success, last item time, consecutive failures).
- **FR-029**: The local admin tool MUST add an account in one command given a source and a handle, creating the source in the same command when it does not exist (name, domain, paywalled flag), all or nothing. It MUST refuse a handle that does not resolve or whose account does not name the same handle back, and MUST refuse a duplicate account.
- **FR-030**: When adding, the tool MUST report which proof it found (handle on the source's domain or a subdomain; valid Bluesky verification) and, when it finds neither, MUST ask for confirmation and store the account as unverified.
- **FR-031**: The tool MUST list accounts with their reading health, deactivate and reactivate an account, and remove an account in one command each. Removing an account MUST keep the items already stored. Removing a source MUST show how many accounts and items go with it and require confirmation, as today.
- **FR-032**: The ingest pass MUST identify accounts by their permanent identifier, never by handle alone. Handles MUST be re-checked at least once a day; when a handle resolves to a different identifier than the stored one, the pass MUST skip that account, record the problem in the pipeline error log, and keep skipping until Chris corrects the catalogue. The tool MUST offer the same check on demand.
- **FR-033**: A small, reviewed, version-controlled seed file MUST hold the starting list of sources and their accounts. Import is idempotent, never deletes entries absent from the file, never overwrites reading health, and validates the whole file before writing anything; export followed by import changes nothing. The seed's old feed entries and feed caveats are removed.
- **FR-034**: The starting list MUST be small (see Assumptions) and every account in it MUST be checked on the day it is added, not copied from the spike. The feature MUST NOT depend on any particular outlet being present.

#### Removing the old version

- **FR-035**: The scheduled news job in each environment MUST run the Bluesky ingest pass. The scheduled enrichment jobs MUST be removed from the deployment definition in both environments. The Gmail newsletter job is untouched.
- **FR-036**: The feed and sitemap fetchers (feature 010) and the Open Graph enrichment worker (feature 012) MUST be deleted from the repo with their tests, fixtures, documentation, workspace and lock entries, coverage-floor entries and settings. No remaining code may import them.
- **FR-037**: The scheduler (feature 014) MUST lose its feed-ingest, enqueue and enrichment code and entry points. What remains or replaces it MUST be the single entry point for scheduled and manual news runs, with subset selection by source, dry-run, the time budget and a run report.
- **FR-038**: The source admin tool (feature 011) MUST lose its feed commands, feed validation fetch and feed parsing, and gain the account commands in FR-029 to FR-033. After this feature the tool MUST make no request to a publisher.
- **FR-039**: All data stored by the old version MUST be deleted from every environment's database when the database changes are applied: every existing news item, every feed, every feed run record, every enrichment queue entry, reader read-marks and reader source selections that point at them, and the old source list. Newsletter data, readers, reader settings, Gmail connections and the reader's-own-follows tables MUST NOT be touched. Deletion happens through this feature's reviewed database change, which applies when Chris merges the pull request, not by an agent running commands against a hosted database.
- **FR-040**: The parts of the data contract and the worker framework that only the old version used (the feed list and its kinds, the feed claim and feed run records, the enrichment queue, its kinds, statuses and claim function, and the fetch-and-poll machinery for publisher feeds) MUST be removed in this feature (FR-044). What other workers need (run records, the pipeline error log, settings, item storage) stays.
- **FR-041**: Each pass MUST be recorded as a run of the news service with posts seen and items written, and each account's outcome, using the worker framework's run records and error log.
- **FR-042**: The manual setup guide's "run one real ingest by hand" section, the required-variable list, the example environment files and the service READMEs MUST be rewritten for the new pass, and every mention of feeds, sitemaps, polling publishers and enrichment as current behaviour MUST go. Spec folders of replaced features stay as history with a one-line "replaced by 018" note. Documents outside the repo that describe the old pipeline (the implementation plan and the feasibility notes) MUST be listed in the pull request so Chris or the coordinator can update them.
- **FR-043**: No new secret is needed. The pass MUST use the existing database address, secret key and contact-address variables, and any new setting MUST have a safe default and be documented by name only. Settings only the old version read MUST be removed.

#### Contract

- **FR-044**: The shared data contract, the database migrations and the worker framework MUST be changed by this feature's own pull request, once, under the exception Chris granted on Dec 9 (see Clarifications); the contract guard MUST name this branch as a one-off exception and nothing wider. All other contract rules apply: the schema is written first, types are generated from it, the version is raised, fixtures and database tests are added, and nothing is applied to a hosted database by an agent. The changes are:
  - the accounts table in FR-028, unique per account identifier, including each account's read point;
  - a record of posts per news item with the fields in FR-023 and FR-024, unique per post address;
  - a way to store a news item so that a repeat of the same source and link updates headline, description and image from the newest post and leaves feed time and first-seen time alone (today's insert ignores repeats), and so that a new item's feed time is the first post's time;
  - a place to remember short links already resolved and posts awaiting a short-link retry;
  - per-account run outcomes in place of per-feed ones;
  - the removals in FR-040 and the data deletion in FR-039.
- **FR-045**: The contract request MUST NOT change the shapes used by the reader's-own-follows feature (Bluesky items, Bluesky accounts and follows per reader) or by newsletters.

#### Tests

- **FR-046**: Every part MUST be tested against saved fixtures and local fakes, never live services. The fixtures MUST be recorded from real posts and include at least: a plain link card; each shortener on the list, including the two-hop case; a card with no subhead; a card with no image; a photo post with the link in the text; a video post; a repost; a quote post with and without its own card; an off-domain card; a re-share with a changed headline; the same story from two accounts of one source; and a "slow down" response.
- **FR-047**: A test MUST fail if any request in a pass goes to a host other than Bluesky's services, the known shorteners and the database.

### Key Entities *(include if feature involves data)*

- **Source**: a news outlet, as today (name, domain, paywalled flag). Unchanged. A source now gets its items from its Bluesky accounts.
- **Source account** (new): one Bluesky account the news feed ingests for a source. A database row Chris adds and removes. Handle, permanent identifier, active flag, how it was judged official, last checked date, reading health. A source can have several; an account belongs to one source.
- **Feed** (removed): the RSS, Atom or sitemap address of a source. The table and its rows are deleted.
- **News item**: one story of one source, as today. Identity is the source plus the canonical story link. Headline, description and image now come from the newest link card; publish time is empty; feed time is the first share.
- **Item post** (new): one Bluesky post that shared a news item. Post address, account, item, posted time, text, like/repost/reply/quote counts, counts-read time. An item has one or more.
- **Read point** (new): per account, the time of the newest post the pass has handled, so the next run continues from there. Part of the source account.
- **Short link** (new): a shortener address and what it resolved to.
- **Pending post** (new): a post whose short link could not be resolved yet, kept for retry for up to 24 hours.
- **Enrichment queue entry** (removed): the table and its rows are deleted.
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
- **SC-008**: Chris can add or remove an account with one command in under a minute, and the next scheduled run reflects it with no deploy. A deliberately changed handle is caught and skipped in tests.
- **SC-009**: After the feature merges, a search of the repo finds no poller or enricher code, job, setting or table outside the historical spec folders and the database migration history (which cannot be rewritten), and the dev database holds zero items, feeds, feed runs or enrichment entries from the old version, with newsletter data and readers unchanged.
- **SC-010**: Chris can run one pass by hand for named sources and read, per account, how many posts were seen, how many items were created or updated, and why the rest were skipped.

## Assumptions

**Points where a default is chosen here. Chris can overturn any of them when he reviews this spec:**

- **The old 25-outlet source list is cleared along with the feeds** (FR-039), and the catalogue restarts from the small list. Chris said all old data goes and that the list starts small. The alternative is to keep the source rows and only delete their feeds and items.
- **The starting list is Chris's to name.** Unless he names one, the seed starts with five accounts that the spike showed working well and that cover both blocked outlets: washingtonpost.com, latimes.com, chicagotribune.com, miamiherald.com and tampabaytimes.bsky.social. Everything else is added later with the admin tool.
- **An account with no proof of being official can still be added after a confirmation** (FR-030), stored as unverified, so adding stays quick.
- **Old data is deleted by this feature's database change**, which applies to dev automatically when Chris merges the pull request (feature 017). Merging is the confirmation; there is no separate command to run. Prod holds no such data yet.
- **Spec folders of replaced features stay** as a record of what was built, with a note. Only code, tests, fixtures, jobs, settings and data are removed.

**Other assumptions:**

- Order on merge to dev: the database change applies (new tables, old tables and data gone), the seed sync adds the starting list, and the scheduled job is switched to the new pass. If the old job runs once in between, it fails harmlessly because what it calls no longer exists.
- Removing packages removes their coverage-floor entries. No floor is lowered for any code that remains (constitution VI).
- The pass reads accounts directly and does not use Bluesky's live stream of posts (the spike tried both). One direct read returns the card, the image address and the counts together; the stream returns neither of the last two and Bluesky describes it as not formally part of its protocol. If the list grows to thousands of accounts, the stream can be added by a later feature.
- Bluesky publishes no numeric limit for its public reading service and calls its limits generous. A full pass is a handful of requests for a small list, plus batched count refreshes.
- Bluesky's terms neither allow nor forbid showing its image addresses in another app (checked Dec 9). Chris chose to show them directly for now. If that changes, switching to stored copies is a separate feature.
- Bluesky's developer guidelines say services must have a way to delete content a user asks to have deleted. Chris decided this does not apply to an app that links to outlets' public posts (decision 4). If Bluesky or an outlet asks for removal, Chris removes the item by hand.
- The image address works in the client without sign-in. Allowing that image host in the client's security settings belongs to the UI feature that shows items.
- Items have no publish time, so anything in the client that shows "published at" uses the feed time for these items. That is a UI concern for a later feature.
- Readers follow sources exactly as today. Because the old source list is cleared, any source selections made on dev so far are cleared with it.
- The reader's-own-follows feature will read Bluesky posts too. Sharing the reading code with it is desirable but not required here.
- The 10-minute schedule, 7-minute budget and scheduled-job hosting from feature 014 stay as they are.
- Prod is not yet configured (its jobs fail on missing settings today). This feature defines the prod job but does not set prod up.
- Outlets change how they post (Houston Chronicle moved to photo posts on Dec 9), so per-account reporting matters more than fixed expectations.
