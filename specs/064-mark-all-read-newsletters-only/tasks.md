# Tasks: Mark all read for newsletters only

**Input**: design documents in `specs/064-mark-all-read-newsletters-only/`. Tests come first (constitution VI).

## Phase 1: Foundational (database rule)

- [ ] T001 Write the failing pgTAP checks in supabase/tests/database/22_hidden_items.test.sql (and fix expectations in 16_client_feed.test.sql and 17_sources_settings.test.sql): `mark_all_read` marks newsletters only, returns nothing for an outlet id, still errors on both ids
- [ ] T002 Add supabase/migrations/20261212200000_mark_all_read_newsletters_only.sql replacing `mark_all_read` with a `source_kind = 'newsletter'` rule (see data-model.md)

## Phase 2: User Story 1 - whole feed marks newsletters only (P1)

**Independent test**: unread stories stay unread after Mark all read in the whole feed; wording names newsletters.

- [ ] T003 [US1] Write failing unit tests in apps/client/src/data/demoApi.test.ts, apps/client/src/feed/useFeed.test.tsx, apps/client/src/pages/Feed.test.tsx and apps/client/src/pages/FeedCounts.test.tsx (stories untouched, count and wording, button disabled with only unread stories, Undo exact)
- [ ] T004 [US1] Make demo `markAllRead` newsletters-only in apps/client/src/data/demoApi.ts
- [ ] T005 [US1] Use the newsletter unread count for the button's enabled state in apps/client/src/pages/Feed.tsx and apps/client/src/feed/useFeed.ts
- [ ] T006 [US1] Name the newsletter count in the confirmation and undo in apps/client/src/pages/MarkAllRead.tsx and apps/client/src/pages/Feed.tsx

## Phase 3: User Story 2 - no button in an outlet's feed (P1)

- [ ] T007 [US2] Write failing test in apps/client/src/pages/Feed.test.tsx and a Playwright regression in apps/client/tests/ui/ (outlet feed has no Mark all read)
- [ ] T008 [US2] Hide the button for an outlet filter in apps/client/src/pages/Feed.tsx

## Phase 4: User Story 3 - one newsletter unchanged (P2)

- [ ] T009 [US3] Add a test that a newsletter's view still marks its items with the plain count in apps/client/src/pages/Feed.test.tsx

## Phase 5: Polish

- [ ] T010 Run `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm gate migration-tests`, Snug and Playwright suites
- [ ] T011 Visual QA report, recording, README status (spec 064 folder)

## Dependencies

T001 then T002; T003 before T004-T006; T007 before T008; US2 and US3 depend on T005.
