---
description: "Tasks for spec 038, feed item colors and logos"
---

# Tasks: Feed item colors and logos

**Input**: Design documents from `/specs/038-feed-item-colors/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/

**Tests**: Required by the constitution (VI): every test task comes before the code it covers.

**Organization**: Grouped by user story (spec.md): US1 type colors (P1), US2 read items gray (P1), US3 logos (P2), US4 Sources order (P2).

## Format: `[ID] [P?] [Story] Description`

## Phase 1: Setup

- [X] T001 Merge `origin/main` into `038-feed-item-colors` once spec 034 (PR 70) has merged (never rebase); resolve conflicts keeping both sides; re-run `pnpm install`
- [X] T002 Run `pnpm gate feature-context` and confirm `.specify/feature.json` points at `specs/038-feed-item-colors`

## Phase 2: Foundational (tokens every story uses)

- [X] T003 Write failing token tests in `packages/ui/src/tokens/tokens.test.ts`: no `--nr-color-accent` in any mode; `--nr-color-news`, `-news-text`, `-news-tint`, `-newsletter*`, `-bluesky*` and `--nr-focus-width` exist per `contracts/ui-tokens.md`; bars ≥ 3:1 and texts ≥ 4.5:1 on the ground; ink on each tint ≥ 4.5:1; e-ink values black
- [X] T004 [P] Write a failing guard test in `packages/ui/src/guards/scan.test.ts` (or a new `no-accent.test.ts` beside it) that scans `packages/ui/src` and `apps/client/src` CSS/TSX for `--nr-color-accent` (SC-001)
- [X] T005 Update `packages/ui/src/tokens/tokens.ts` per research R1 and `contracts/ui-tokens.md` (compute sage shades with `contrast.ts`, record exact values in the contract), then regenerate `packages/ui/src/tokens/tokens.css` with the token build (never by hand)
- [X] T006 Replace every accent use in `packages/ui/src/components/{NavTabs,NavSidebar,Switch,RadioRow,CountBadge,Button,GoogleButton,SignInPanel,LetterFrame}/*.css` and `packages/ui/src/components/state.css` with ink and weight per research R2 (focus `--nr-focus-width` ink ring with offset; selected tab/sidebar 4px ink bar + bold; switch/radio ink fill; badge ink ground)
- [X] T007 Replace every accent use in `apps/client/src/app.css`, `apps/client/src/pages/public.css`, `apps/client/src/pages/feedHidden.css`, `apps/client/src/pages/sources/sources.css` with ink and weight (research R2); links ink + underline
- [X] T008 Update component tests that assert accent styling (NavTabs, NavSidebar, Switch, RadioRow, CountBadge, SignInPanel) and the snapshot pages in `packages/ui/src/snapshots/` so `pnpm --filter @news-reader/ui test` passes

**Checkpoint**: no accent anywhere; T003 and T004 pass.

## Phase 3: User Story 1, tell news from newsletters at a glance (P1) 🎯 MVP

**Goal**: unread items show their type color on the bar and time.

**Independent Test**: demo feed in light and dark: unread news cobalt, unread newsletters coral, no other color on screen.

- [X] T009 [P] [US1] Write failing tests in `packages/ui/src/components/FeedItem/FeedItem.test.tsx`: unread article/newsletter/bluesky items carry `data-kind` and use the matching bar and time tokens; read items use none
- [X] T010 [US1] Update `packages/ui/src/components/FeedItem/FeedItem.css`: bar and time from `--nr-color-{news,newsletter,bluesky}` and `-text` by `data-kind` when `data-read='false'`; focus ring ink (FR-006)
- [X] T011 [P] [US1] Write a failing Playwright test in `apps/client/tests/ui/feed-colors.spec.ts`: computed colors of unread news and newsletter bars/times in light and dark; e-ink all black; axe clean
- [X] T012 [US1] Make T011 pass (demo data already has both kinds; add a demo newsletter item if needed in `apps/client/src/data/demo*.ts`)

## Phase 4: User Story 2, read items fade to gray (P1)

**Goal**: read items lose color; their pictures and logos are grayscale (#56).

**Independent Test**: mark an item read: no type color, grayscale lead/thumbnail/logo; mark unread restores color.

- [X] T013 [P] [US2] Extend `packages/ui/src/components/FeedItem/FeedItem.test.tsx`: read items' images and logo get the grayscale class; unread do not
- [X] T014 [US2] Add `filter: grayscale(1)` for `.nr-feed-item[data-read='true']` lead image, thumbnail and logo picture in `packages/ui/src/components/FeedItem/FeedItem.css` (research R3)
- [X] T015 [US2] Extend `apps/client/tests/ui/feed-colors.spec.ts`: read item computed `filter` is grayscale; mark unread (item menu) restores it

## Phase 5: User Story 3, see who an item is from (P2)

**Goal**: outlet Bluesky pictures and newsletter monograms beside source labels (#49).

**Independent Test**: outlets with stored pictures show them; newsletters show initials; failing or missing pictures show initials.

### Contract and database

- [X] T016 [US3] Add `avatar_url` to `packages/contracts/schemas/source-account.schema.json` (data-model.md `source_accounts.avatar_url`) and `source_avatar_url` to `packages/contracts/schemas/feed-entry.schema.json` (data-model.md `feed_items.source_avatar_url`); raise both `x-version` (minor) and `packages/contracts/VERSION` to 4.3.0 (4.1.0 and 4.2.0 were taken by specs 035 and 040); add valid/invalid fixtures (http address, over 2,048 characters) and update `packages/contracts/fixtures/manifest.json`; run `pnpm gate contracts --write`
- [X] T017 [US3] Write the failing database test `supabase/tests/database/20_feed_item_colors.test.sql` per `contracts/database.md` (follow the `db-migration` skill)
- [X] T018 [US3] Write `supabase/migrations/20261211210000_feed_item_colors.sql` per `contracts/database.md` and data-model.md (`source_accounts.avatar_url`, `source_logos()`, `feed_items.source_avatar_url`, `feed_unread_counts().avatar_url`); local Supabase only; `pnpm gate migration-tests`

### Worker

- [X] T019 [P] [US3] Write failing pytest cases in `services/news/bluesky/tests/` (ingest and store tests): avatar taken from own posts' `author.avatar`; reposts' authors ignored; missing `avatar` key stores null; no own posts leaves `avatar_url` out of the PATCH (research R4)
- [X] T020 [US3] Implement avatar capture in `services/news/bluesky/src/news_reader_news_bluesky/ingest.py` (`_read`) and the `avatar` argument of `account_read` in `services/news/bluesky/src/news_reader_news_bluesky/store.py` (data-model.md `source_accounts.avatar_url`)

### UI

- [X] T021 [P] [US3] Write failing tests `packages/ui/src/components/SourceLogo/SourceLogo.test.tsx`: picture with `alt=""`, `loading="lazy"`, `referrerpolicy="no-referrer"`; error swaps to monogram; `initials()` cases from spec edge cases (one word, punctuation, emoji, no letters → glyph, accented letters, RTL order) (research R6, R7)
- [X] T022 [US3] Implement `packages/ui/src/components/SourceLogo/{SourceLogo.tsx,SourceLogo.css}` and export it from `packages/ui/src/index.ts`; sizes feed/row/list; tint by kind; e-ink ring; read gray
- [X] T023 [US3] Add the `logo` prop to `FeedItemModel` and render `SourceLogo` before `SourceLabel` in `packages/ui/src/components/FeedItem/FeedItem.tsx` (tests first in `FeedItem.test.tsx`)
- [X] T024 [P] [US3] Write failing tests in `apps/client/src/feed/model.test.ts` and `apps/client/src/data/feedApi.test.ts`: `source_avatar_url` maps into `model.logo`; counts carry `avatar`
- [X] T025 [US3] Map `source_avatar_url` in `apps/client/src/feed/model.ts` and `avatar_url` in `apps/client/src/data/feedApi.ts`; add pictures to the demo outlets (local placeholder images, not real outlet logos) in the demo data
- [X] T026 [US3] Extend `apps/client/tests/ui/feed-colors.spec.ts`: outlet logo shows; a failing logo address falls back to initials (no broken image); newsletter monogram shows initials

## Phase 6: User Story 4, newsletters first on Sources, logos on rows (P2)

**Goal**: Sources lists Newsletters above Outlets; Sources rows and the filter list show logos and type-colored counts (#68, FR-017a).

**Independent Test**: open Sources (with and without Gmail): Newsletters first; open the feed filter: newsletters first, logos, colored counts.

- [X] T027 [P] [US4] Write failing tests in `apps/client/src/pages/Sources.test.tsx` (or the existing Sources tests) and `apps/client/src/pages/SourceFilter.test.tsx`: section order, logos on rows, `nr-count--news` / `nr-count--newsletter` classes, filter option order newsletters first
- [X] T028 [US4] Move the Newsletters section above Outlets in `apps/client/src/pages/Sources.tsx`; add `SourceLogo` to newsletter rows there and to `apps/client/src/pages/sources/OutletRow.tsx`; type-colored count classes in `countClass` and `apps/client/src/pages/sources/sources.css`; section markers per mockup
- [X] T029 [US4] Update `packages/ui/src/components/SourceRow/SourceRow.tsx` (+ test) to take a logo and kind, and its snapshot page in `packages/ui/src/snapshots/`, so the design-system reference matches the app's `OutletRow` and newsletter rows
- [X] T030 [US4] Add logos, colored counts and newsletters-first order to `apps/client/src/pages/SourceFilter.tsx` (research R8)
- [X] T031 [US4] Extend `apps/client/tests/ui/` Sources and filter specs: order and logos; axe clean

## Phase 7: Polish and cross-cutting

- [X] T032 Run `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm check:tooling`; 100% changed-line coverage
- [X] T033 Visual QA (visual-qa skill): `pnpm gate snug`, Playwright UI suites with axe, screenshots of feed, Sources, filter list, Settings, sign-in, newsletter frame in light/dark/e-ink at phone and desktop widths compared with `design/png/`; add a regression test for each layout bug fixed; `pnpm gate qa-report --write` and fill `specs/038-feed-item-colors/visual-qa/report.json`
- [X] T034 `pnpm record:ui`, publish `.recordings/` as an artifact, comment the link on PR 73 via REST, `pnpm record:link`
- [X] T035 Push, watch CI (watch-ci skill) until CI summary passes on the head
- [X] T036 Run `/speckit-converge` and implement every task it adds
- [ ] T037 Update the PR 73 body (skills run, contract change summary), mark ready; comment on issues #49, #50, #56, #68; after merge, run the quickstart dev check for SC-004 (read-only) or ask Chris to

## Dependencies and execution order

- Setup (T001) waits for PR 70 to merge.
- Foundational (T003–T008) blocks every story.
- US1 and US2 both touch `FeedItem.css`: do US1 then US2.
- US3: contract (T016) → database (T017–T018) and worker (T019–T020) in parallel → UI (T021–T026).
- US4 needs `SourceLogo` (T022) and the counts' `avatar` (T025).
- Polish after all stories.

## Parallel examples

- T003 and T004 together; T009 with T011; T019 with T021 and T024; T027 alongside T029's test.

## Implementation strategy

MVP is US1 + US2 on top of the token change (colors and gray read items, no contract change). Then US3 (contract, migration, worker, logos), then US4. Each story is checked with visual QA before the next.
