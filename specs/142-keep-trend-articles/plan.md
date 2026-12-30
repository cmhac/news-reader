# Implementation Plan: Keep articles in their trends

**Branch**: `142-keep-trend-articles` | **Date**: 2026-12-30 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/142-keep-trend-articles/spec.md`

## Summary

One migration. `trends` becomes unique per Bluesky key and name, with at most one live row per key. `record_trends` ends the row with the old name instead of emptying it, and never deletes from `trend_items`. The outlet count that decides about cards counts matching articles from the last 24 hours, and is worked out again at every read. `feed_trends` puts those articles first. No worker or app code changes, because both go through these functions.

## Technical Context

**Language/Version**: SQL and PL/pgSQL on Supabase Postgres

**Primary Dependencies**: none new

**Storage**: `public.trends` (uniqueness), `public.trend_items` (rows are kept)

**Testing**: pgTAP (`supabase/tests/database/49_keep_trend_articles.test.sql`, and `48_trending_stories.test.sql` where it says that a rename empties a trend)

**Target Platform**: Supabase dev, applied by the deploy after the merge

**Project Type**: database functions used by the trends job, the topics worker and the app

**Performance Goals**: `feed_trends()` answers in the same time with 100 articles in a trend (SC-004). It took 34 ms on dev on Dec 29

**Constraints**: constitution VIII; the functions' signatures don't change, so the old and new app and workers both work during the deploy

**Scale/Scope**: about 100 live trends at most, a few hundred articles each

## Constitution Check

- I Spec-driven: yes. Chris approved the approach on Dec 30. The 24-hour rule is named in the pull request for Chris to check.
- II Chris merges: yes.
- V Contract: no field changes. The schema's description and `x-version`, and `VERSION`, rise because the uniqueness of `trends` changes. The migration ships with database tests.
- VI Tests: written first.
- VII UI: nothing under `apps/client`, `apps/desktop` or `packages/ui` changes. No interface text.
- VIII Content rules: still only trend names and article links. A card's rows are recent articles with followed outlets first. The full list has followed outlets first. "The newest trend that at least 5 outlets cover" now means cover in the last 24 hours, which narrows the rule and doesn't break it.
- IX Secrets: none.

No violations. Re-checked after design: unchanged.

## Project Structure

```text
specs/142-keep-trend-articles/
├── spec.md  plan.md  research.md  data-model.md  quickstart.md  tasks.md  README.md
├── contracts/database.md

supabase/migrations/20261230160000_keep_trend_articles.sql
supabase/tests/database/49_keep_trend_articles.test.sql
supabase/tests/database/48_trending_stories.test.sql   # the rename part
packages/contracts/schemas/trend.schema.json, trend-item.schema.json, VERSION, generated types
CLAUDE.md                                              # the trending stories note
```

**Structure Decision**: all behavior is in the database functions that spec 141 made, so the change stays there.

## Complexity Tracking

None.
