# Research: Bluesky news ingest

Sources are the Dec 9 spike (report https://claude.ai/artifact/2wP1itmBA9iNRLvAwAAHPs, scripts and data in project files `research/bluesky-spike-dec9/`) and live checks made on Dec 9, 2026 while planning. Anything not measured is marked as an assumption.

## R1 How posts are read: accounts directly, no live stream

Decision: read each account with `app.bsky.feed.getAuthorFeed` on `https://public.api.bsky.app` (no key), newest first, 100 per page, until the account's saved read point minus an overlap of 30 minutes, or the backfill window (24 hours), whichever is later. Jetstream is not used.

Rationale:
- One response holds everything the pass stores: the link card (`embed.external` with `uri`, `title`, `description` and a ready `thumb` address on `cdn.bsky.app`), the four counts, the post time and the author's DID and handle. Checked live on Dec 9 against washingtonpost.com.
- Jetstream delivers the raw record only: no counts and no image address. Every new post would still need a `getPosts` call, so the stream would be a second way of learning which posts exist, not a replacement.
- For a small list it is slower: the spike's 24-hour catch-up for 30 accounts took 66 seconds, against 5.6 seconds to poll 29 accounts.
- Bluesky describes Jetstream as not formally part of the protocol; the spec already required a direct-read fallback for that reason. Keeping only the direct read removes a websocket dependency, a saved cursor and the duty to prove two paths store the same thing.
- At a few hundred accounts the direct read is a few hundred small requests per pass at 4 at a time, still inside the budget. If the list ever reaches thousands, the stream can be added as a separate feature.

Spec change: FR-003, the "first run", "stream unavailable" and related edge cases, the Reading position entity and one assumption were amended; the read point is now per account.

Alternatives: Jetstream with direct-read fallback (the spec's first wording; rejected above). `getPosts` only (needs the post addresses first). The relay firehose (far heavier).

## R2 Filter and what counts as the account's own post

Decision: request `filter=posts_and_author_threads` and decide in code, from the response itself:
- an entry with a `reason` (repost) is skipped as "repost", including a repost of the account's own post (that post is already recorded);
- a post whose `record.reply.parent.uri` belongs to another DID is skipped as "reply"; a reply to the account's own post is kept;
- pinned posts are not requested (`includePins` is left off).

Confirmed while recording fixtures (Dec 9): across about 3,800 entries from 22 accounts the filter returned replies inside the account's own threads and no reply to another account. The code still checks the parent, in case that changes.

Rationale: the code does not depend on the filter's exact meaning; the filter only reduces what is returned. Assumption to confirm when fixtures are recorded: this filter returns self-thread replies.

## R3 The link card

Decision: accept `embed.$type` of `app.bsky.embed.external#view`, and the `media` part of `app.bsky.embed.recordWithMedia#view` when that is an external view (a quote post with its own card). Everything else with a link facet or a web address in the text is "no link card"; with neither it is "no link". An empty title or a `uri` that is not http(s) is "invalid card".

Image: the view's `thumb` value is stored as given (`https://cdn.bsky.app/img/feed_thumbnail/plain/<did>/<cid>`). It is stored only when its host is `cdn.bsky.app`; any other host is dropped (assumption: none occur; the spike saw only this host).

Description: trimmed; empty or equal to the title becomes null; longer than 1,000 characters (the contract's limit) is cut at the last space at or before 999 characters and ends with an ellipsis character. Title longer than 3,000 characters is cut the same way.

## R4 Links

Decision (pure functions in `links.py`):
- canonical form: scheme `https`, host lower-cased with a leading `www.` removed, path kept as is except a trailing slash removed (the root path stays `/`), no query, no fragment, no port, no credentials.
- own domain: the canonical host equals the source's `domain` or ends with `.` plus it.
- shortener list (FR-013): `bit.ly`, `nyti.ms`, `on.wsj.com`, `bloom.bg`, `wapo.st`, `trib.al`, `buff.ly`, `theatln.tc`, `visitlink.me` and any subdomain of it, `mrf.lu`, `chicagotrib.net`. Hosts are compared with `urlsplit(...).hostname` (the spike's port bug).
- order of tests for a card link: own domain, then shortener, else "off-domain" (the host is added to the report).

Query strings are dropped entirely, as the spec says. Assumption carried from the spike: none of the outlets identifies a story by query parameter.

## R5 Resolving short links

Decision: `GET` the short link with redirects off, read `Location`, repeat while the next host is on the shortener list, at most 5 requests; stop at the first other host and never request it. A relative `Location` is resolved against the current address. No cookies, 10-second time limit, body not read, 1 second between requests to the same host, the worker's user agent.

`GET` and not `HEAD`: the spike used `HEAD` and all 3,546 links resolved, but several shorteners document only `GET`; the response body is discarded either way. The fixtures record the `Location` chain.

Cache: `short_links` (short address, resolved address) is read before any request and written after a success, so a short link is asked once ever (FR-014).

Failure: timeout, a 4xx or 5xx, no `Location`, or more than 5 hops. The post goes to `pending_posts` with the time first seen. Every pass retries pending posts (their views are re-read with `getPosts`, so a retry takes the normal path); after 24 hours the row is deleted and counted as "unresolved link".

## R6 Storing: one function call per batch

Decision: the pass sends accepted posts in batches of up to 50 to the new function `ingest_news_posts(rows)`, which in one transaction per call:
1. inserts the news item for `(source_id, external_id)` when missing, with `feed_time` = the supplied post time (already clamped by the worker, FR-017) and `first_seen_at` = now;
2. inserts the post record for `uri` when missing;
3. sets the item's title, description and image from this row when this post is the newest post recorded for the item (non-empty values only), and reports whether anything changed;
4. returns, per row, the item id and three flags: item created, item updated, post created.

Rationale: FR-019 and FR-020 need the three steps atomic and order-independent; two overlapping runs or a retried pending post must not let an older card win. The function is part of this feature's migration (see contracts/database.md).

Before calling it the pass asks which post addresses are already in `item_posts` (one `GET` with `uri=in.(...)`) and drops them, so the 30-minute overlap does not re-resolve links or rewrite rows.

Alternatives: worker-core's `insert_items_ignore` plus separate inserts (cannot update, not atomic). PostgREST upsert on `items` (the partial unique index makes PostgREST's conflict handling fail, as spec 013 found).

## R7 Feed time

Decision: the worker computes each post's time: `record.createdAt`, unless it is later than now or more than 24 hours before `indexedAt` (when Bluesky first saw the post), in which case `indexedAt`; never later than now. The item's `feed_time` is that value for the first post of the story.

Dependency: today's `items_before_insert` trigger overwrites `feed_time` with `first_seen_at` when `published_at` is null. This feature's migration changes the trigger to keep a supplied `feed_time` (still capped at `first_seen_at`) when `published_at` is null. Newsletter items always supply the same value for both, so nothing changes for them (a database test pins this). Without it, items would sort by the minute the pass ran, up to 10 minutes late and all at once after a backfill.

"First saw" is taken as `indexedAt` and not the pass's clock, so a 24-hour backfill does not misjudge old posts.

## R8 Read point, overlap, failure and backoff

Decision: per account, on `source_accounts`:
- `read_through`: the newest post time handled; only ever raised (`PATCH ... &or=(read_through.is.null,read_through.lt.<value>)`).
- a successful read sets `last_success_at`, zeroes `consecutive_failures` and `failure_reported`, clears `next_read_at`.
- a failed read raises `consecutive_failures` and sets `next_read_at` with worker-core's `next_poll_at` (10-minute base, doubling, 6-hour cap, honouring Retry-After). At 6 consecutive failures with `failure_reported` false, one `pipeline_errors` entry is recorded and the flag set.
- the pass reads accounts that are active, have no handle mismatch, and whose `next_read_at` is null or past. `--force` ignores `next_read_at`.

No lease: two overlapping passes may read the same account, and storing is repeatable.

A 429 from Bluesky: wait the Retry-After time when it fits the remaining budget, otherwise stop reading accounts and end the pass normally.

## R9 Handle checks

Decision: accounts are read by DID. Once a day per account (`handle_checked_at` older than 24 hours) the pass calls `com.atproto.identity.resolveHandle` for the stored handle. A different DID sets `handle_mismatch_since`, records one pipeline error and stops reading that account until `source-admin account check --fix` or a remove and re-add clears it. A handle that does not resolve at all, or a failed check, changes nothing and is tried again on the next pass: it is not proof of a different account, and reading goes by DID (refined during implementation, Dec 9).

Evidence rule when adding (`identity.py`, shared with the admin tool): "domain_handle" when the handle equals the source's domain or is a subdomain of it; else "bluesky_verified" when `getProfile` reports `verification.verifiedStatus` of `valid`; else "unverified" after confirmation. The tool also requires that the profile for the DID names the same handle back.

## R10 Count refresh

Decision: after the accounts, with whatever budget remains: select `item_posts` with `posted_at` within 48 hours and `counts_read_at` older than 60 minutes, oldest reading first, up to 1,000; ask `app.bsky.feed.getPosts` 25 at a time; send the answers to the new function `refresh_post_counts(rows)`. A post missing from the answer (deleted) is given the current time as `counts_read_at` and keeps its counts (FR-027). Any failure here is logged and counted, never fatal (FR-025).

## R11 Package, entry point and Render

Decision: `python -m news_reader_news_bluesky ingest`. In `render.yaml`, `news-ingest-dev` and `news-ingest-prod` keep their names and schedule and change `buildCommand` (`--package news-reader-news-bluesky`) and `startCommand`; the two `news-enrich-*` blocks are removed.

Manual step for Chris: Render does not delete a service when its block leaves the blueprint. Confirmed during implementation against Render's Blueprint documentation (https://render.com/docs/infrastructure-as-code, read Dec 9, 2026): "With one exception, removing a definition from a Blueprint file does not delete the corresponding resource" (the exception is Postgres read replicas). The same page says to remove the definition and sync first, then delete by hand, because a resource deleted while still in the file is created again by the next sync. `news-enrich-dev` is already suspended; Chris deletes `news-enrich-dev` and `news-enrich-prod` in the dashboard.

The scheduler package is deleted outright: every module in it is about feeds or enrichment.

## R12 Settings

Decision: no new environment variable. Flags with defaults: `--budget 420`, `--backfill-hours 24`, `--refresh-hours 48`, `--sources`, `--force`, `--dry-run`. Existing variables used: `SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `POLLER_CONTACT`, optional `POLLER_USER_AGENT`. The admin tool keeps its own `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`. Variables only the enricher read are removed from `deploy/required-env.yaml` and the example files, if any exist (to be listed in tasks).

## R13 Contract and database changes in this pull request

Decision (Chris, Dec 9, decision card): this pull request edits the contract once. Two migration files. The first adds: new domains, tables, policies and functions, and the trigger change. The second removes: delete every `platform = 'news'` item and every source (reader source selections and read-marks go by cascade), drop `feed_runs`, `enrichment_queue`, `items.feed_id` and its index, `feeds`, `claim_due_feeds`, `claim_due_enrichment`, recreate `insert_items_ignore` without `feed_id`, drop the domains nothing uses any more. JSON Schemas change first and types are generated from them; `packages/contracts/VERSION` goes to 1.2.0 with the additions and 2.0.0 with the removals. The work is ordered additions, new code, deletion of old code, removals, so every commit passes its hooks.

What happens on merge to dev (feature 017's deploy): both migrations apply, then the seed sync imports the five sources and accounts, and Render syncs the blueprint. If the old `news-ingest-dev` build runs once in between, its claim call fails because `claim_due_feeds` is gone; it cannot re-create old data. Prod has no data and is not configured.

Nothing is applied to a hosted database from the thread (CLAUDE.md); the migration is tested on the local stack only, including a test that loads old-version rows first and checks that newsletter data, readers, Gmail connections and the reader's-own-follows tables survive.

The contract guard gets a one-off, named exception for this branch (plan, Complexity Tracking).

## R14 Admin tool and seed

Decision: `source-admin account add|list|pause|resume|remove|check`, `source-admin list|inspect|edit|remove` for sources, and `seed import|export|verify` with a version 2 file: each source lists `accounts` (handle, did, evidence, checked_on, active). Removed: `validate`, `add` with feeds, `feed ...`, `pause`/`resume` of feeds, `fetch.py`, `parse.py`, `validate.py`. `seed verify` re-checks each handle against Bluesky (no publisher request).

The seed's five accounts (spec Assumptions) are checked on the day they are written, with the tool, not copied from the spike.
