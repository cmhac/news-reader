# Research: Publication registry

Checked on Dec 27, 2026, unless noted. Volumes come from a holiday weekend.

## R0. What spec 123 added

The service table is `short_link_services`, with `kind` set to `own` or `general`. An outlet's confirmed services are in `outlet_short_links`. It decided what to keep with `on_domain` in two places in `ingest.py`, `_own` and `_may_ask`. Both now use the rules.

## R1. Reading the stream

**Decision**: Bluesky's Jetstream v2, `wss://jetstream.us-east.bsky.network/xrpc/network.bsky.jetstream.subscribeEvents?collections=app.bsky.feed.post&kinds=commit`, with `jetstream.us-west` as the fallback. Resume with a time in microseconds, not a sequence number.

**Rationale**: [Bluesky's page](https://bsky.network/docs/jetstream/) recommends v2 for new projects, asks for no sign-in, and accepts a time as the cursor. Sequence numbers differ between the two servers, so a time lets the job switch server. Delivery is at least once, so everything downstream ignores repeats. Tests today resumed 23.8 hours back on both servers.

**Alternatives**: v1 (older, still works), an always-on reader (new cost), Bluesky's search (needs sign-in and has its own limits).

## R2. Volume, bursts and time

**Decision**: Read until the pass's start time or for 120 seconds, whichever is first, and carry on in the next pass. Ignore a post dated more than 24 hours before the stream received it.

**Rationale**: The live stream ran at about 40 posts a second. The hour before the test held bursts of up to about 4,000 a second, because two accounts sent more than 460,000 old posts. Only 220,755 of 944,337 new posts were dated today. The test decoded 959,437 events in 30 seconds with 17 seconds of computing, so decoding every message is cheap enough. The job takes 12 seconds on average and took 41 at most in the past week.

**Measured** (Dec 27, the job's own reader against the live stream, ten national outlets, nothing stored):

| Read | Posts read | Links matched | Stories | Time | Computing | Memory |
| --- | --- | --- | --- | --- | --- | --- |
| The last 10 minutes | 27,568 | 119 | 66 | 12 s | 1.3 s | 52 MB |
| From 24 hours back, stopped at the 120-second limit | 2,334,254 | 2,520 | 767 | 130 s | 100 s | 60 MB |

The second read got through about 15 of the 24 hours, so a full day's gap takes two passes. Bluesky closed the connection on earlier long reads, so the reader takes turns between the two servers and carries on from the last post. Ten of the 130 seconds were spent waiting for the connection to close; that wait is now 1 second.

## R3. Which outlet an address belongs to

**Decision**: One pure function over all outlets' rules. The longest host wins, then the longest section. At equal length, "belongs" beats another outlet's "left out". Hosts and sections compare in lower case without `www.`.

An official post is filed under the outlet that owns the address, even when another listed outlet posted it (story 1, scenario 2). If that outlet is paused, the post is skipped. An outlet that keeps links to other sites keeps all its own posts except addresses its own rules leave out.

**Alternatives**: Deciding in SQL as well as Python would mean two copies of the rule. The database only checks that two outlets don't own the same rule.

## R4. Main domain

**Decision**: `sources.domain` stays the main domain. A database trigger keeps its row in `source_domains` in step, so the seed, `source-admin` and Admin need no change. No two of the 10 outlets on dev share a domain, so the move needs no manual step.

## R5. Domains found in posts

**Decision**: The job adds up new official link posts per outlet, day, host and first section, and keeps 30 days. Addresses already covered and short links go into one "other" row, which is needed for the 5% rule. A database function applies the thresholds, removes ignored ones and names the section when all links to a host share it. A section made only of digits is a date, not a section.

Each account's newest posts, up to 300 and 30 days back, are counted once on release, so suggestions don't take weeks to appear. That reads at most 3 pages per account, for at most 5 accounts per pass.

A section of a site another outlet owns, such as `nytimes.com/athletic`, is suggested only when no outlet has a rule for that section and more than half of the account's link posts go there. Otherwise every outlet that links to a big paper would be offered part of it.

**Alternatives**: Spec 123's skipped-link records last 7 days and hold no total.

**What is added by itself**: Chris asked for this on Dec 27, with a rule that filters out common platforms. A database function, `add_clear_domains`, runs after the counts in each pass. The list of platforms is `packages/contracts/data/general-sites.json`, by kind, and the job hands it over.

The limit is 5 posts and a fifth of the links, not the 3 posts and 5% used for suggestions. The finished rule was run on the newest posts (up to 600, 30 days back) of 78 other outlets on Dec 27. Their short links were followed only for the first 60 of each.

| Site | Outlet | Share of links | Result |
| --- | --- | --- | --- |
| hcn.org | High Country News | 57 of 58 | Added |
| thebanner.com | The Baltimore Banner | 60 of 60 | Added |
| nytimes.com/athletic | The Athletic | 240 of 241 | Suggested: another outlet's site |
| youtube.com, youtu.be, podcasts.apple.com | Reuters, Quanta, KFF Health News | 6% to 15% | Suggested: platforms |
| miamiherald.com | Four sister papers | 3 of 60 each | Neither, because Miami Herald has it |

Without Miami Herald in the list, a 5% limit would have made miamiherald.com another paper's domain. Nothing in the test fell between 15% and 98%, so a fifth leaves room on both sides.

An outlet that shares other sites' stories, such as Longreads, gets nothing by itself, because its most linked site is someone else's. Short-looking links are left out of the count, since an outlet's own shortener (`cnn.it`, `n.pr`) would otherwise look like its main site until it is learned.

## R6. Counting people without knowing them

**Decision**: Replace each account ID with HMAC-SHA256 of the ID using `SHARER_KEY`, and keep it for 7 days with the story, the time and the headline from the preview. The key is an environment variable that Render makes itself (`generateValue`, [a random 256-bit value made when none exists](https://render.com/docs/blueprint-spec)). Without the key, shared reading is off and says so; official accounts are read as usual.

Render's page doesn't say whether this works for cron jobs, so it is checked on dev. If it doesn't, Chris adds one value by hand.

**Rationale**: A plain hash could be reversed by hashing every known account. Keeping the key out of the database means a copy of the database alone names nobody. The time comes from the stream and not from the post, so it can't be faked.

**Automated accounts**: the database counts different stories per mark, outlet and day (UTC). Marks over 30 are left out of every count for that day, including stories they had already counted for.

## R7. Pictures

**Finding**: Bluesky's picture address contains the account ID of someone who posted it. The same picture asked for without that ID, or with another account's, gave a 404. So an address "shown from Bluesky and not copied" (FR-021) breaks "never keep a stranger's account ID" (FR-024, SC-008). The spec missed this, so Chris was asked.

**Decision**: Link to Bluesky's copy (Chris, Dec 27). Count pictures by their content code only, with no account ID. When a story is added, the job takes the address from one of the people in memory in that pass, preferring the most common picture. A picture address is therefore never stored for a story that isn't added, and never beside a scrambled ID. If nobody in that pass had a picture, the next sharer who has one fills it in.

**Alternatives**: copy the picture to our storage (stores publishers' pictures, which Chris ruled out on Dec 9), or show none until the outlet posts the story.

## R8. Deciding what is added

**Decision**: One database function records shares and returns stories that qualify. A second adds them. A story qualifies when its outlet is on, enough counted people shared it within 7 days, two of them agree on the headline, and the date in its address is at most 2 days before both the first share and the day it is added. The last part is what SC-004 asks for.

**Headlines**: compared after removing "(Gift Article)" and similar endings, the outlet's name after a dash or bar, repeated spaces, and differences in case and quote marks. The most common original wording is shown.

**Dates**: `/2026/12/26/`, `/2026/dec/26/`, `2026-12-26` and `20261226` in the path. A month alone is no date.

## R9. When the outlet posts it later

**Decision**: Today's `ingest_news_posts` already updates the one item per address and never changes its time. It changes so that an official post replaces a shared story's headline and summary, and its picture when the official post has one.

## R10. Route of each story

**Decision**: `item_routes` (item, route, time), closed to readers. Existing news items get `account`. Feeds later add one value to the route list.

**Alternatives**: A column on `items` would show readers how a story arrived (FR-033).

## R11. Bluesky's developer guidelines

**Read today** at [bsky.network/docs/developer-guidelines](https://bsky.network/docs/developer-guidelines/). Nothing forbids this use. Three points apply:

- *Deleting content a user has asked to be deleted*: scrambled IDs go after 7 days, and Remove story deletes a picture address at once.
- *Public contact information*: the Privacy page has no contact address today. Raised with Chris.
- *Reasonable security for user information*: R6 and closed tables.

## R12. Cost

A normal pass adds an estimated 5 to 15 seconds. Render bills cron jobs by running time, so this is far below the $3 limit in SC-006. Measured on dev in the first week.

## R13. Setting up the existing outlets

**Checked on Dec 27**: every link the 10 existing outlets' official accounts posted in the past 30 days, with short links followed.

| Outlet | Links | Its own sites | Left out |
| --- | --- | --- | --- |
| Chicago Tribune | 1,981 | chicagotribune.com | None |
| Grist | 46 | grist.org | None |
| Los Angeles Times | 1,535 | latimes.com | None |
| Longreads | 41 | longreads.com (23) | 18 links to other publishers, 1 or 2 each |
| Miami Herald | 1,716 | miamiherald.com | Sister papers such as sacbee.com and charlotteobserver.com, a few links each |
| The New York Times | 641 | nytimes.com | None |
| ProPublica | 259 | propublica.org and its subdomains | Apple Podcasts (5), YouTube (1), a job board (1) |
| Tampa Bay Times | 382 | tampabay.com | None |
| The Atlantic | 719 | theatlantic.com | None |
| The Washington Post | 1,456 | washingtonpost.com | YouTube (1) |

**Result**: The rule in FR-010, run on these links with the finished code, adds nothing. The main domain is the whole list for all ten, and no left-out address reached the limits in FR-008. The migration turns on "Keep links to other sites" for Longreads.

**The past 7 days**: an account is read a week back until its past month has been counted for suggestions, which happens once, in the first pass that reads it well. A mark set by the migration would not do: the old job could still run between the migration and the new release, and clear it. About 6 stories should arrive this way, all from Longreads, because spec 123 read the week again when it shipped. A newly added account follows the same path, so its first reading also covers 7 days (FR-039). Until now a new account went back only 24 hours.

**Shared links**: between 12:37 PM ET on Dec 26 and the same time on Dec 27, 94 stories of these outlets were shared by three people with an agreed headline and a fresh date. Dev already had 46. The other 48 were from The New York Times (45), The Washington Post (2) and the Los Angeles Times (1). At five people there were about 35. This was one holiday weekend day, and official accounts were not taken out of the count.

