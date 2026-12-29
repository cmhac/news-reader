# Implementation Plan: Trending stories

**Branch**: `141-trending-stories` | **Date**: 2026-12-29 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/141-trending-stories/spec.md`

## Summary

A new job reads Bluesky's trends list every 10 minutes, takes the article links out of each trend's posts and stores the articles with their trend. The topics worker, which already turns every article into a vector, decides which of a trend's articles match each other and what topic they are about. One database function gives a reader the trends worth showing, already in their order, and the client places at most one card in Latest and one in each topic section. News sites the app doesn't know are checked against Bluesky's verification and Wikidata, and become outlets, wait in Admin or are skipped. Every pass records how it went, Admin shows an outage, and the alerts worker tells administrators once per outage.

## Technical Context

**Language/Version**: Python 3.11 (workers), TypeScript 5 with React (client), PL/pgSQL (Supabase Postgres)

**Primary Dependencies**: httpx and the existing `news-reader-worker-core`, `news-reader-news-bluesky`, `news-reader-topics` (numpy) and `news-reader-alerts` packages; Ionic React client, `@news-reader/ui`. No new package.

**Storage**: Supabase Postgres. Four new service-only tables: `trends`, `trend_items`, `found_sites`, `trend_health` ([data-model.md](data-model.md)).

**Testing**: pytest with fakes and made-up fixtures, pgTAP against the local stack, Vitest, Playwright, Snug and axe

**Target Platform**: Render cron jobs; web, iOS, Android and desktop clients

**Project Type**: monorepo with workers, database and client

**Performance Goals**: a trends pass ends within 5 minutes; `feed_trends()` answers within 300 ms with 100 live trends; the feed's first screen never waits for it (SC-006)

**Constraints**: public Bluesky and Wikidata endpoints without a login; back off on 429; no request to a publisher; no post, handle or account ID of a person stored or logged

**Scale/Scope**: 25 trends and about 3,500 posts per pass, about 7,300 Bluesky calls a day; about 70 new outlets expected over time, at most 3 per pass and 20 per day

## Constitution Check

*Checked before research and again after the design.*

- **I, II**: spec first, draft pull request 258. Chris asked for spec and build in one go (Dec 29, 12:13 PM ET). No merge permission.
- **V**: new schemas, enums, `item-route` and `service` values and the alert payload change in JSON Schema first. Contract goes to 6.16.0. Migration with pgTAP test 48.
- **VI**: tests first in every phase, fixtures made up by hand. No live site in a test.
- **VII**: Snug, axe, Playwright in three modes, visual QA report, one recording of the feed and full-list flow.
- **VIII**: needs the amendment in FR-025 (4.7.0). Approved with the spec, in this pull request. Without it a trend card would break "folding" (not the same story) and "newest first" (a fixed place in Latest). Likes and post counts are never read into any variable.
- **IX**: no new secret.
- **Interface text**: `ui-copy` skill and review.

No unjustified violation. The amendment is recorded under Complexity Tracking.

## Project Structure

### Documentation (this feature)

```text
specs/141-trending-stories/
├── plan.md  research.md  data-model.md  quickstart.md  tasks.md
├── contracts/   database.md, worker.md, client.md
├── design/      exported screens
├── ui-copy/  visual-qa/
```

### Source Code (repository root)

```text
packages/contracts/schemas/            trend, trend-item, found-site, found-site-state, trend-health,
                                       trend-error-kind, trends-alert-push; item-route, service
supabase/migrations/20261229200000_trending_stories.sql
supabase/tests/database/48_trending_stories.test.sql
packages/worker-core/                  Service.trends
services/news/bluesky/src/news_reader_news_bluesky/
├── trends.py        reading and checking the list and the feeds
├── trend_links.py   links in one feed → articles and unknown sites
├── found_sites.py   Bluesky and Wikidata checks, names, language
├── trend_store.py   database access
├── trend_run.py     one pass, health, run record
└── cli.py           `trends` subcommand
services/topics/src/news_reader_topics/trends.py   matching and topic, called from run.py
services/alerts/src/news_reader_alerts/            administrators' alert
render.yaml                                        cron `trends-dev` (dev only, like `topics-dev`, which it needs)
apps/client/src/
├── trends/          TrendCard, TrendList, placeTrends, trendsApi, trends.css
├── sections/        layout, groups, blocks place the cards
├── feed/            held rows for articles outside the feed
├── pages/Feed.tsx   route /feed/trend/:id
├── pages/admin/     notice, Found in trends, Added automatically
└── alerts/, pwa/    the administrators' alert opens Admin
```

**Structure Decision**: The job lives in the existing Bluesky package because it needs its registry rules, link cleaning, headline checks and Bluesky client. It has its own command and its own cron job, so a failure there can't touch news (FR-023). Matching lives in the topics worker because the vectors are there.

## Complexity Tracking

| Violation | Why needed | Simpler alternative rejected because |
|-----------|------------|--------------------------------------|
| Principle VIII: cards for articles that aren't the same story, at a fixed place | Chris's request and choices 1 and 2 | Placing by time only: the posting-frequency credit puts Latest hours ahead of the clock, so no trend would ever be in Latest |
| A second cron job | FR-023: isolated from news | A stage inside news-ingest shares its time budget and its failures |
