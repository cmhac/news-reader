# Research: Trending stories

Measured on Dec 29, 2026 in three test threads (issues 254, 255 and 256). The samples hold real posts, so they stay out of this public repo.

## R1. Reading the trends

- **Decision**: `app.bsky.unspecced.getTrends?limit=25`, then `app.bsky.feed.getFeed` for `at://<did>/app.bsky.feed.generator/<id>` from each trend's link, up to 2 pages of 100, 4 at a time. No login.
- **Rationale**: 25 is the most the list gives. A trend's feed holds about 150 posts. That is about 7,300 calls a day, and none were refused in the test.
- **Alternatives**: `getTrendingTopics` has no feed for each trend. Searching for the name finds unrelated posts.

## R2. A trend's identity

- **Decision**: key is `<did>/<id>` of Bluesky's trending account. Name and articles are replaced together by each read. A new name resets `named_at`, and "newest" is by `named_at`.
- **Rationale**: 6 of 102 trends were renamed in 53 minutes and one kept 4 of 39 links. Bluesky's `startedAt` and `status` change without meaning, so they aren't used.

## R3. Which links are articles

- **Decision**: the link card of a post, or of the post it quotes. The address goes through the existing `canonical()`, `Rules.owner()`, `clean_headline()`, `unusable_title()` and `story_date()`. Distinct authors per article are counted in memory, inside one feed read, and thrown away.
- **Rationale**: a link card's text is written by the poster's app, so it can be faked. Two people or the outlet itself is Chris's choice 7. A post whose author asks not to be shown signed out counts, but its card isn't used.
- **Note**: `canonical()` drops the query. ABC News needs its `id`, so that one parameter is kept for abcnews.com and abcnews.go.com.

## R4. Which articles match

- **Decision**: in the topics worker. An article's vector is compared with the others in its trend. Around the article with the most outlets at similarity 0.88 or more, those articles are the core. An article matches if it is at 0.86 or more from any core article. At least 3 outlets: news. At least 5: may be in Latest.
- **Rationale**: kept 92 of 111 news trends and let in 7 of 44 others.
- **Alternatives**: matching inside the trends job would need the model there too. An LLM is ruled out by spec 113.
- **Same story twice**: two live trends whose cores share at least half of the smaller one's articles, or whose core centers are at 0.93 or more, are one story. The one with more outlets stays, then the older name.

## R5. Topic

- **Decision**: the most common main topic among matching articles. The trend's `topics` list holds that topic's codes, so the client files it with the same `homeOf` that files articles.

## R6. Unknown sites

- **Decision**: `getProfile` for the site's own domain as handle (`verification.verifiedStatus`), and one SPARQL query to Wikidata for up to 30 sites by official website (P856) with a news type. Both: added. One: Admin. Neither: skipped, checked again after 30 days.
- **Rationale**: 62 of 62 names were right. A page's own site name can't be used, since it says whatever the page says.
- **English**: more than half of the account's last 50 posts read as English in a common-word check, and so do they and the link titles together. The language a post names isn't used: on Dec 29, Le Monde's 50 French posts all named English, 40 of The Kyiv Independent's English posts named Ukrainian, and the Guardian's named none, while the text check found 0, 49 and 49 of 50. Without an account, only the word check on the titles seen.
- **Clashes**: same name, or a Wikidata entry whose other websites belong to an outlet: waits in Admin (Politico and Politico Europe).
- **Courtesy**: Wikidata asks for a User-Agent that says what the client is (browser-like ones got 403). The job uses the worker's own.

## R7. Pace of new outlets

- **Decision**: at most 3 per pass and 20 per day. The first read of an account asks for at most 5 pages, which news-ingest already limits per pass (`FIRST_COUNTS`), and accounts already known are read first.
- **Rationale**: dozens at once would use up news-ingest's 420 seconds.

## R8. Failures

- **Decision**: one row of health. The kinds `gone` and `changed` alert at once, `other` after 30 minutes. The alerts worker decides, so a job that never runs is noticed too.
- **Alternatives**: email needs a sender the workers don't have. Using push means only administrators with alerts on hear about it; everyone else sees the notice in Admin.

## R9. Reading it on the client

- **Decision**: one call next to the feed's first page. If it fails or is late, the feed shows without cards, and nothing is inserted later into a feed being read.
- **Rationale**: SC-006 and "nothing moves while reading" (spec 137).
