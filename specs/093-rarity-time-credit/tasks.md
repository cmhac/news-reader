---
description: "Tasks for spec 093: favor less frequent sources in the feed"
---

# Tasks: Favor less frequent sources in the feed

**Input**: Design documents from `/specs/093-rarity-time-credit/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/ranking.md, quickstart.md

**Tests**: Required by constitution VI: each test task comes before the code it covers.

## Format: `[ID] [P?] [Story] Description`

## Phase 1: Setup

- [X] T001 Amend constitution principle VIII to allow only the spec 093 posting-frequency credit and bump to 4.0.0 in `.specify/memory/constitution.md`

## Phase 2: Foundational (contract and database)

- [X] T002 [P] Add schema `packages/contracts/schemas/item-rank.schema.json` (x-db.table item_ranks; fields per data-model.md ItemRank.item_id, ItemRank.rate, ItemRank.credit_hours, ItemRank.rank_time, ItemRank.computed_at)
- [X] T003 [P] Add optional `rank_time` to `packages/contracts/schemas/feed-entry.schema.json` (data-model.md FeedEntry.rank_time), raise x-version to 3.4.0
- [X] T004 Add valid and invalid fixtures for ItemRank and FeedEntry.rank_time in `packages/contracts/fixtures/` and the manifest, raise `packages/contracts/VERSION` to 6.3.0, run `pnpm gate contracts --write`
- [X] T005 Write pgTAP tests first in `supabase/tests/database/33_rarity_time_credit.test.sql`: table, RLS (reader sees own newsletter ranks and news ranks, not another reader's), reference credit cases from contracts/ranking.md, outlet days-watched clamp, sender 30 days, cap 0–12, Bluesky ranks at its feed time with no rate, view exposes rank_time, every item is in the view, ranked order needs no sort
- [X] T006 Write migration `supabase/migrations/20261216210000_rarity_time_credit.sql`: item_ranks table (data-model.md ItemRank.*), index, RLS select policy, `rank_items(items[])` security definer function, statement-level AFTER INSERT trigger, sender/feed_time partial index, backfill, `feed_items` view with rank_time; run `supabase db reset --local && supabase test db`

## Phase 3: User Story 1 - Rarer sources rise in the main feed (P1)

**Goal**: Main list ordered and paged by ranking time; real time labels; day headings follow ranked order; "N new" by real time.

**Independent Test**: Demo feed shows a rare source's older item above a frequent source's newer one (Playwright), with real time labels.

- [X] T007 [P] [US1] Vitest first for the rule in `apps/client/src/feed/rarity.test.ts` (contracts/ranking.md cases, outlet clamp, sender 30 days, cap, `rankTime(entry)` fallback to feed_time)
- [X] T008 [P] [US1] Implement `apps/client/src/feed/rarity.ts` (credit, rate, rankEntries for demo rows, rankTime)
- [X] T009 [US1] Tests then code: `before()` compares rank time in `apps/client/src/feed/order.ts` and `order.test.ts`; `newest()` stays by rank; add `latestFeedTime()` for "N new"
- [X] T010 [US1] Tests then code: `Cursor` gains `rankTime`; `page()` orders and pages by rank_time in `apps/client/src/data/feedApi.ts` and `feedApi.test.ts`
- [X] T011 [US1] Tests then code: `useFeed` passes rank cursor and uses the latest real feed time for `newSince` in `apps/client/src/feed/useFeed.ts` and `useFeed.test.tsx`
- [X] T012 [US1] Tests then code: day heading from min(rank time, now), time label real, in `apps/client/src/feed/model.ts` and `model.test.ts`
- [X] T013 [US1] Tests then code: demo rows get rank_time from rarity.ts and sort/page by it in `apps/client/src/data/demoApi.ts` and `demoApi.test.ts` (FR-014)
- [X] T014 [US1] Playwright `apps/client/tests/ui/feed-rarity.spec.ts`: rare item above newer frequent item, no repeated day heading; fix any existing feed specs whose expected order changes

## Phase 4: User Story 2 - Unread newsletters ordered by rarity (P1)

**Goal**: Pinned group ordered by rank time; pinned set unchanged (2 newest per sender by real time).

**Independent Test**: Demo pinned group lists the rarer sender's newsletter first.

- [X] T015 [US2] Tests then code: `pinned()` orders by rank_time, `newestPerSender` still by feed_time, in `apps/client/src/data/feedApi.ts`, `apps/client/src/feed/order.ts` and their tests; same in `demoApi.ts`
- [X] T016 [US2] Tests: leaving the pinned group and Undo insert by rank time in `apps/client/src/feed/useFeed.test.tsx`

## Phase 5: User Story 3 - Frequency per source on its own scale (P2)

**Goal**: Rate per outlet/sender, separate references.

**Independent Test**: pgTAP cases for new outlet (60 items in 3 days ≈ 20/day), four senders of one publication each weekly, same rate across kinds gives different credits.

- [X] T017 [US3] Add the three Story 3 cases to `supabase/tests/database/33_rarity_time_credit.test.sql` and to `apps/client/src/feed/rarity.test.ts`

## Phase 6: Polish

- [X] T018 Run `pnpm lint`, `pnpm typecheck`, `pnpm test`, Snug and the Playwright feed suites; visual QA in light, dark and e-ink; `pnpm gate qa-report --write` into `specs/093-rarity-time-credit/visual-qa/report.json`
- [X] T019 `pnpm record:ui`, publish recording, comment on PR 175, `pnpm record:link`
- [X] T020 Update `specs/093-rarity-time-credit/README.md` status and tick tasks; update project memory note

## Dependencies

Setup → Foundational (T002–T006) → US1 (T007–T014) → US2 (T015–T016, uses T009/T010) → US3 (T017) → Polish.

## Parallel examples

- T002 and T003 (different schemas); T007 and T008 with T005 (different packages).

## Implementation strategy

MVP is US1 on top of the database ranking; US2 is a small change once ordering by rank exists; US3 adds checks of the rule already built in T006/T008.

## Phase 7: Convergence

- [X] T021 Assert in `apps/client/tests/ui/feed-rarity.spec.ts` that day headings never repeat in ranked order and a lifted item sits under today's heading per FR-009 (partial)
- [X] T022 Add a `apps/client/src/feed/useFeed.test.tsx` case: Undo after hiding puts an item with a credit back in its ranked place per FR-007 (partial)
