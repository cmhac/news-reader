# Implementation Plan: Favor less frequent sources in the feed

**Branch**: `093-rarity-time-credit` | **Date**: 2026-12-16 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/093-rarity-time-credit/spec.md`

## Summary

Every news item and newsletter gets a stored ranking time: feed time plus a credit of 2 × log2(reference ÷ rate) hours, clamped to 0–12, where rate is the source's items per day over the 30 days up to the item (outlets: watched from their first item, 1–30 days; senders: 30 days) and the reference is 48/day for outlets, 2/day for newsletters. A new table `item_ranks` holds rate, credit and rank time per item; an `AFTER INSERT` trigger on `items` fills it for every write path, and the migration backfills existing items. The `feed_items` view exposes `rank_time`; the client pages, pins, inserts and draws day headings by it, while time labels and "N new" stay on real time. The sample feed computes the same rule in TypeScript. Constitution VIII is amended (4.0.0) to allow this one adjustment.

## Technical Context

**Language/Version**: SQL (Postgres 17, Supabase), TypeScript 5 (React/Ionic client), JSON Schema 2020-12 (contract)

**Primary Dependencies**: Supabase PostgREST, supabase-js, Vitest, Playwright, pgTAP

**Storage**: Supabase Postgres: new table `public.item_ranks`, trigger on `public.items`, `feed_items` view gains `rank_time`

**Testing**: pgTAP (`supabase/tests/database/33_rarity_time_credit.test.sql`), Vitest (rarity rule, order, feedApi, demoApi, useFeed, model), Playwright UI (feed order in demo)

**Target Platform**: Web, iOS, Android, desktop (one client)

**Project Type**: Web/mobile app with a Postgres backend

**Performance Goals**: Feed first page as fast as today (SC-003): the view adds one indexed primary-key join; the view joins every item to its ranking, so a page in ranked order reads the ranking index with no sort; the trigger runs once per insert statement and ranks all its rows in one windowed pass.

**Constraints**: No LLM or paid calls; no per-reader learning; nothing on screen changes except order and day grouping; credit never above 12 h.

**Scale/Scope**: A few thousand items per reader on dev (2,193 items total on Dec 16); workers insert tens of items per 10-minute run.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Check |
|-----------|-------|
| I Spec-driven | Spec approved by Chris in thread (Dec 16, 3:37 PM ET); full Spec Kit run in PR 175. |
| II Chris merges | Agent opens PR, watches CI; no merge without his permission naming PR 175. |
| V Contract | New schema `item-rank.schema.json` (`x-db.table: item_ranks`), `feed-entry` gains optional `rank_time` (minor), VERSION 6.2.0 → 6.3.0, fixtures, migration with pgTAP tests. |
| VI Tests first | Tasks put each test before its code; 100% changed-line coverage. |
| VII UI | Order and day grouping change (UI impact minor, no mockups needed); visual QA in light/dark/e-ink and a recording. |
| VIII Newest-first, no ranking | **Violated as written.** Amended in this PR (MAJOR, 3.5.0 → 4.0.0): newest first by ranking time, where the only adjustment allowed is the posting-frequency credit of spec 093; no engagement ranking, scoring or personalization. Chris asked for the feature and approved the spec; he approves the amendment by merging. |
| X CI | No gate changes. |

Post-design re-check: unchanged; the only violation is VIII, resolved by the amendment.

## Project Structure

### Documentation (this feature)

```text
specs/093-rarity-time-credit/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/ranking.md
└── tasks.md
```

### Source Code (repository root)

```text
.specify/memory/constitution.md                 # VIII amended, 4.0.0
packages/contracts/schemas/item-rank.schema.json  # new
packages/contracts/schemas/feed-entry.schema.json # + rank_time
packages/contracts/fixtures/{valid,invalid}/      # item-rank, feed-entry fixtures
packages/contracts/VERSION                        # 6.3.0
packages/contracts/src/generated/, packages/contracts-py/.../generated/  # regenerated
supabase/migrations/20261216210000_rarity_time_credit.sql
supabase/tests/database/33_rarity_time_credit.test.sql
apps/client/src/feed/rarity.ts (+ test)           # the rule in TypeScript, rankTime(entry)
apps/client/src/feed/order.ts                     # before() by rank time; newestPerSender by real time
apps/client/src/feed/model.ts                     # day heading from min(rank time, now)
apps/client/src/feed/useFeed.ts                   # cursor with rank time; newSince by max real time
apps/client/src/data/feedApi.ts                   # order/keyset by rank_time; pinned fetched as before, sorted by rank_time in the client
apps/client/src/data/demoApi.ts                   # demo rows ranked with rarity.ts
apps/client/tests/ui/feed-rarity.spec.ts          # Playwright: rare source above newer frequent one
```

**Structure Decision**: Database computes and stores the ranking (one place covers all four write paths); the client only sorts by it. TypeScript copy of the rule exists only for the sample feed, checked against the same cases as the pgTAP test.

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| Constitution VIII (no ranking) | Chris asked for rarer sources to rise (issue 124) | Keeping newest first is the problem being solved |
| Rule duplicated in SQL and TypeScript | The sample feed has no database (FR-014) | Leaving the demo newest-first would make UI tests and recordings show the wrong order |
