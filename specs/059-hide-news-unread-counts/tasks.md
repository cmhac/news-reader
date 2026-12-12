---

description: "Tasks for spec 059: unread counts for newsletters only"
---

# Tasks: Show unread counts for newsletters only

**Input**: Design documents from `/specs/059-hide-news-unread-counts/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/ui-counts.md, quickstart.md

**Tests**: Required (constitution VI, spec FR-010): each test task comes before the code it covers and must fail first.

**Organization**: Tasks are grouped by user story.

## Format: `[ID] [P?] [Story] Description`

## Phase 1: Setup

- [ ] T001 Confirm the branch is current with `origin/main` and note whether PR 110 (spec 058, `apps/client/src/pages/SourceFilter.tsx`) has merged; if it has, merge main in before touching `SourceFilter.tsx`

## Phase 2: Foundational (the one rule)

- [ ] T002 [P] Write failing unit tests in `apps/client/src/feed/counts.test.ts` for `countsUnread(kind)`, `newsletterUnread(counts)` (skips hidden rows and non-newsletter rows), `viewUnread(filter, counts)` (whole feed = newsletter sum, sender = its count, outlet or Bluesky = null) and `unreadNewslettersLabel(n)` ("1 unread newsletter", "3 unread newsletters"), per `data-model.md` (SourceCount.kind, SourceCount.unread, SourceCount.hidden)
- [ ] T003 Implement `apps/client/src/feed/counts.ts` so T002 passes (research R2)

## Phase 3: User Story 1 - The feed never shows how many news stories are unread (P1)

**Independent test**: header shows "N unread newsletters", nothing in an outlet's view, "N unread" in a newsletter's view.

- [ ] T004 [US1] Add failing tests in `apps/client/src/feed/useFeed.test.tsx` for a new `shownUnread` value (null in an outlet view; newsletter sum in the whole feed; unchanged by marking a story read) while `unread` keeps counting everything
- [ ] T005 [US1] Add failing tests in `apps/client/src/pages/Feed.test.tsx` for the header meta text in the whole feed, an outlet's feed and a newsletter's feed, including "Updated …" with no count when zero (contracts/ui-counts.md)
- [ ] T006 [US1] Expose `shownUnread` from `apps/client/src/feed/useFeed.ts` using `viewUnread`
- [ ] T007 [US1] Render the header meta from `shownUnread` in `apps/client/src/pages/Feed.tsx` ("N unread newsletters · updated", "N unread · updated", or "Updated …")

## Phase 4: User Story 2 - Source lists count newsletters only (P1)

**Independent test**: outlets show no count in the Sources panel and on the Sources page; newsletters keep "N unread"; All sources reads "N unread newsletters".

- [ ] T008 [P] [US2] Add failing tests in `apps/client/src/pages/SourceFilter.test.tsx`: no count on outlet or Bluesky rows, "N unread" on newsletter rows, "N unread newsletters" or nothing on All sources
- [ ] T009 [P] [US2] Add failing tests in `apps/client/src/pages/Sources.test.tsx`: outlet rows show no unread count, newsletter rows keep theirs
- [ ] T010 [US2] Change `apps/client/src/pages/SourceFilter.tsx` to show counts only via `countsUnread`, and the All sources count labelled with `unreadNewslettersLabel`; pass `newsletterUnread(counts)` as `total` from `apps/client/src/pages/Feed.tsx`
- [ ] T011 [US2] Remove the unread count from `apps/client/src/pages/sources/OutletRow.tsx` (and its `unread` prop and `countClass` use where now unused) and stop passing it from `apps/client/src/pages/Sources.tsx`

## Phase 5: User Story 3 - Mark all read does not reveal a news count (P2)

**Independent test**: whole feed and outlet feed show "Mark everything as read?", "Mark all read", "Marked read"; a newsletter's feed keeps the numbers.

- [ ] T012 [US3] Add failing tests in `apps/client/src/pages/Feed.test.tsx` (or a new `MarkAllRead.test.tsx`) for `ConfirmMarkAll` and `UndoBar` with `count: null` and with a number, and for the feed passing a number only in a newsletter's view; Mark all read stays enabled with unread stories and no unread newsletters (FR-007)
- [ ] T013 [US3] Make `count` nullable in `apps/client/src/pages/MarkAllRead.tsx` (question, button, undo text) and pass `null` from `apps/client/src/pages/Feed.tsx` unless the view is a newsletter's

## Phase 6: User Story 4 - The landing page does not count news (P3)

- [ ] T014 [US4] Add a failing assertion that the example caption has no "unread" count (existing landing test or `apps/client/tests/ui/auth-pages.spec.ts`), then drop the count from `apps/client/src/pages/ExampleFeed.tsx`

## Phase 7: Polish and cross-cutting

- [ ] T015 Add `apps/client/tests/ui/unread-counts.spec.ts` (Playwright, demo data): walks the feed header, Sources panel, an outlet's feed, a newsletter's feed, the Sources page and Mark all read, and fails on any number that changes when a story is marked read (SC-001, FR-010), and checks that the unread look of stories, the "Unread newsletters" group and the Sources badge still show (FR-009)
- [ ] T016 Update existing tests and e2e locators that expect "N unread" for outlets or a mixed total (`apps/client/tests/ui/*.spec.ts`, `apps/client/e2e/*`), without weakening what they check
- [ ] T017 Run `pnpm lint`, `pnpm typecheck`, `pnpm test` and the coverage gates for `apps/client`
- [ ] T018 Visual QA (`visual-qa` skill): Snug, axe, screenshots of the feed, Sources panel, Sources page and Mark all read in light, dark and e-ink; write `specs/059-hide-news-unread-counts/visual-qa/report.json`
- [ ] T019 Record with `pnpm record:ui`, publish the artifact, comment it on PR 112, `pnpm record:link`
- [ ] T020 Final bookkeeping: tick tasks, README status, project memory note, PR body

## Dependencies

- T002-T003 block every story. US1 and US2 both edit `Feed.tsx` (do T007 before T010's Feed change). US3 edits `Feed.tsx` after US1. US4 is independent.
- T015-T020 come after all stories.

## Parallel examples

- T008 and T009 (different test files).
- T014 alongside any of US1-US3.

## Implementation strategy

MVP is US1 + US2 (the visible counts). US3 and US4 follow in the same pull request; one push after converge.
