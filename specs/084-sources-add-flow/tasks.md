# Tasks: Sources shows followed outlets, with an Add new sources flow

**Input**: Design documents from `specs/084-sources-add-flow/` (plan.md, spec.md, research.md, data-model.md, contracts/ui.md, quickstart.md)
**Tests**: required by the constitution (VI): every task writes its unit tests first; Playwright regression tests cover the new layouts.

## Phase 1: Setup

- [x] T001 Record the feature in `.specify/feature.json` (`specs/084-sources-add-flow`) and confirm `pnpm gate feature-context` shows spec 084

## Phase 2: Foundational (client interfaces both backends need)

- [x] T002 [P] Write tests, then add `ViewOptions.limit` to `FeedApi.page` (default `PAGE_SIZE`; `hasMore` still correct) in apps/client/src/data/feedApi.ts and apps/client/src/data/feedApi.test.ts (research R1)
- [x] T003 [P] Write tests, then honour `limit` in the demo backend in apps/client/src/data/demoApi.ts and apps/client/src/data/demoApi.test.ts
- [x] T004 [P] Write tests, then add `CatalogueApi.chosen()` reading the reader's `reader_sources` ids (data-model.md: Followed outlet) in apps/client/src/data/catalogueApi.ts and apps/client/src/data/catalogueApi.test.ts (research R2)
- [x] T005 [P] Write tests, then implement `chosen()` from the shared hidden set in apps/client/src/data/demoCatalogue.ts and apps/client/src/data/demoCatalogue.test.ts
- [x] T006 Support `GET /rest/v1/reader_sources` (the reader's chosen ids from `state.hidden`) and `limit` on source-filtered `feed_items` in the Playwright stub apps/client/tests/support-supabase.ts
- [x] T007 [P] Write tests, then add `discoverSearch.ts` (trim, lower-case, accent-blind match on name or domain) in apps/client/src/pages/sources/discoverSearch.ts and its test (research R5)

## Phase 3: User Story 1 - Sources lists only the outlets I follow (P1) 🎯 MVP

**Goal**: Sources shows Newsletters, then only followed outlets (alphabetical), then "Add new sources"; empty state when none.
**Independent test**: follow 3 of 5 demo outlets; Sources lists exactly those 3 and the button (contracts/ui.md, Sources).

- [x] T008 [US1] Rewrite apps/client/src/pages/Sources.test.tsx for the followed-only list: ordering by name, "N outlets" line, row opens `/feed?source=`, "Add new sources" navigates to `/sources/discover`, empty state, inactive followed outlet shows "No new stories", no "Request an outlet" link, newsletters unchanged
- [x] T009 [US1] Implement the followed list in apps/client/src/pages/Sources.tsx using `catalogue.chosen()`; remove spec 079's on/off ordering, the "of M in your feed" line and the intro about turning outlets off (new intro: "Open an outlet to see only its stories.")
- [x] T010 [P] [US1] Create the row component (logo, name, meta, open) in apps/client/src/pages/sources/FollowedRow.tsx with styles in apps/client/src/pages/sources/sources.css (tokens only)
- [x] T011 [US1] Update apps/client/src/pages/sources/Sources.admin.test.tsx so the admin requests section still renders above the lists

## Phase 4: User Story 2 - Add outlets through Discover (P1)

**Goal**: `/sources/discover` with search, outlet cards (two headlines, Follow/Following, See recent stories) and `/sources/discover/:id` preview with a Follow bar.
**Independent test**: open Discover, search "tamp", follow Tampa Bay Times, go back: it is on Sources (contracts/ui.md, Discover and Preview).

- [x] T012 [P] [US2] Write tests for the card in apps/client/src/pages/sources/OutletCard.test.tsx: logo, name, domain, up to two headlines that open at the publisher, "No recent stories yet", Follow/Following labels and `aria-pressed`, busy state
- [x] T013 [P] [US2] Write tests for Discover in apps/client/src/pages/sources/Discover.test.tsx: only active unfollowed outlets A to Z, count label, search narrowing and "N match", no-match result with Request an outlet carrying the query, all-followed message, follow saves at once and shows status, failure rolls back with an alert, story load failure per card
- [x] T014 [P] [US2] Write tests for the preview in apps/client/src/pages/sources/OutletPreview.test.tsx: header, stories newest first opening at the publisher, Follow bar toggles, unknown id shows the error state, Back to Discover
- [x] T015 [US2] Implement apps/client/src/pages/sources/OutletCard.tsx (story times via `timeLabel` from apps/client/src/feed/model.ts; links through apps/client/src/native/openLink.ts)
- [x] T016 [US2] Implement apps/client/src/pages/sources/Discover.tsx (stories with `feed.page(..., { limit: 2 })` in parallel; two-column grid from 900 px content width)
- [x] T017 [US2] Implement apps/client/src/pages/sources/OutletPreview.tsx (stories with `FeedItem` from `@news-reader/ui`, no menu; sticky Follow bar)
- [x] T018 [US2] Route `/sources/discover` and `/sources/discover/:id` inside apps/client/src/pages/Sources.tsx and add their tests to apps/client/src/pages/Sources.test.tsx

## Phase 5: User Story 3 - Stop following from Sources (P2)

**Goal**: swipe-to-reveal "Stop following" on touch, ⋯ menu on pointer, Undo bar.
**Independent test**: stop following an outlet, see it leave with Undo, find it again on Discover (contracts/ui.md, Sources).

- [x] T019 [P] [US3] Write tests in apps/client/src/pages/sources/FollowedRow.test.tsx: touch swipe past the threshold reveals the button (a vertical drag does not), tapping it stops following, swiping back closes; the reveal button is reachable by keyboard and named "Stop following <name>"; pointer ⋯ opens the menu (Open its stories, Stop following), Escape and outside click close it
- [x] T020 [US3] Implement swipe-to-reveal and the ⋯ menu in apps/client/src/pages/sources/FollowedRow.tsx (research R3; `(pointer: coarse)` as the feed does)
- [x] T021 [US3] Wire stop following, the Undo bar (6 s, apps/client/src/pages/UndoBar.tsx) and save failures into apps/client/src/pages/Sources.tsx with tests in apps/client/src/pages/Sources.test.tsx

## Phase 6: User Story 4 - Request a missing outlet from Discover (P3)

**Goal**: "Request an outlet" lives at the end of Discover and in its no-match result.
**Independent test**: Discover → Request an outlet → the form opens with the search text as the name; Back returns to Discover.

- [x] T022 [US4] Let apps/client/src/pages/sources/RequestOutlet.tsx take an initial name (from `?name=`) and return to the screen it came from, with tests in apps/client/src/pages/Sources.test.tsx

## Phase 7: Polish & cross-cutting

- [x] T023 [P] Replace apps/client/tests/ui/sources-order.spec.ts with apps/client/tests/ui/sources-followed.spec.ts (followed-only list, ⋯ menu, touch reveal, Undo, axe in light, dark, e-ink at 320, 390 and 1280 px)
- [x] T024 [P] Add apps/client/tests/ui/sources-discover.spec.ts (Discover cards, search, no match, follow, preview, two-column desktop, axe in three modes, no horizontal overflow at 320 px)
- [x] T025 Update apps/client/tests/ui/sources-settings.spec.ts and any other suite that toggled outlets on Sources or used its Request link (apps/client/tests/ui/feed-quick-fixes.spec.ts) to the new flow
- [x] T026 Add recording scripts for `/sources?demo=reader&rec=followed`, `/sources/discover?demo=reader&rec=discover` and `/sources/discover?demo=reader&rec=preview` in tooling/src/recording-scripts.ts
- [x] T027 Run the visual-qa skill on Sources, Discover and preview (light, dark, e-ink; phone and desktop), fix findings with regression tests, run `pnpm gate snug`, then `pnpm gate qa-report --write` into specs/084-sources-add-flow/visual-qa/report.json
- [x] T028 Run `/speckit-converge`, implement every convergence task, tick tasks here, set the README status, update project memory
- [ ] T029 Run `pnpm record:ui`, publish the recording, push once, comment the link on PR 157, `pnpm record:link`, watch CI until CI summary passes, mark the PR ready

## Dependencies

- Phase 2 blocks everything. US1 (Phase 3) before US2 and US3 (both change Sources.tsx). US4 after US2 (Discover hosts the link). Polish last.
- Parallel: T002–T005 and T007; T010 with T008; T012–T014; T019 with US2 work in other files; T023 with T024.

## Implementation strategy

MVP = Phase 2 + US1 + US2 (a reader can see what they follow and add more). Then US3 (stop following), US4, polish. One push at the end (constitution X).
