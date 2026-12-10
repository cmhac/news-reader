---

description: "Task list for spec 023 client feed"
---

# Tasks: Client feed

**Input**: Design documents from `specs/023-client-feed/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/, quickstart.md, design/ (approved mockups)

**Tests**: Required by the constitution (VI): every implementation task is preceded by its tests, which must fail first.

**Organization**: Tasks are grouped by user story (spec.md: US1 read the feed, US2 open an item, US3 sign in, US4 filter by source, US5 states). Sources and Settings (FR-023, FR-030, FR-031) and "Mark all read" (FR-007a) sit with the story they extend.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to

## Phase 1: Setup

- [X] T001 Add `dompurify` 3.5.1 (exact pin) to `apps/client/package.json` and update `pnpm-lock.yaml` (research R4)
- [X] T002 [P] Update key routes in `tooling/src/routes.ts` to `/feed`, `/feed/letter/demo-letter-1`, `/sources`, `/settings`, `/sign-in` and adjust `tooling/src/routes.test.ts` (or the test that pins the list) so the gates and `record:ui` cover the new screens (plan Complexity Tracking)

---

## Phase 2: Foundational (blocking)

**Contract and database first (constitution V), then the data layer every story uses.**

- [X] T003 Write failing pgTAP tests in `supabase/tests/database/16_client_feed.test.sql` for the view and the three functions as listed in `contracts/feed-view.md` (data-model.md `Feed entry.source_id`, `Feed entry.sender_id`, `Feed entry.source_name`, `Feed entry.source_kind`; functions `feed_unread_counts`, `mark_all_read`, `mark_items_unread`), and change the "reader with no selections" expectation in `supabase/tests/database/04_queues_feed.test.sql` to "sees every outlet's news"
- [X] T004 Add `source_id`, `sender_id`, `source_name`, `source_kind` to `packages/contracts/schemas/feed-entry.schema.json` (x-version 2.0.0, major: new required fields), raise `packages/contracts/VERSION` to 3.0.0, add valid and invalid fixtures under `packages/contracts/fixtures/`, run `pnpm gate contracts --write` to regenerate types (data-model.md `Feed entry`)
- [X] T005 Write migration `supabase/migrations/20261210040000_client_feed.sql`: replace `public.feed_items` (security invoker, grants unchanged), add `feed_unread_counts()`, `mark_all_read(...)`, `mark_items_unread(...)` with `search_path = ''`, grants to `authenticated` only; run `supabase db reset --local && supabase test db` until T003 passes (FR-003)
- [X] T006 [P] Write failing tests in `apps/client/src/feed/model.test.ts`, then implement `apps/client/src/feed/model.ts`: map a feed entry to the `FeedItemModel` of `@news-reader/ui` (news → article with lead/compact/no image, newsletter, Bluesky), clock time `2:41p`, day headings (Today none, "Yesterday", weekday and date), source key (data-model.md `FeedItemView`)
- [X] T007 [P] Write failing tests in `apps/client/src/data/feedApi.test.ts` (fake supabase client), then implement `apps/client/src/data/feedApi.ts`: `FeedApi` interface and Supabase implementation of page (keyset), newSince count, unreadCounts, markRead, markUnread, markAllRead, undoMarkAll, newsletterBody, session and auth actions (contracts/feed-view.md, research R2, R3)
- [X] T008 [P] Write failing tests in `apps/client/src/data/demoApi.test.ts`, then implement `apps/client/src/data/demoData.ts` (sample headlines labelled as samples, the five dev outlets, two newsletters, ids such as `demo-letter-1`) and `apps/client/src/data/demoApi.ts` implementing `FeedApi` in memory (research R6)
- [X] T009 Write failing tests in `apps/client/src/data/backend.test.ts`, then implement `apps/client/src/data/backend.ts` choosing Supabase, demo (dev builds without config; signed out on `/sign-in`) or a configuration error (research R6)
- [X] T010 [P] Write failing tests in `apps/client/src/feed/readQueue.test.ts`, then implement `apps/client/src/feed/readQueue.ts` (localStorage `nr.readQueue.v1`, latest wins, flush) (data-model.md `Read queue`, research R7)
- [X] T011 Write failing tests in `apps/client/src/shell/RequireReader.test.tsx` and `apps/client/src/shell/AppShell.test.tsx`, then implement `RequireReader.tsx` (signed out → `/sign-in`, remembers the target) and `AppShell.tsx` (`NavTabs` under 768 px, `NavSidebar` from 768 px, Feed, Sources, Settings) (FR-027, contracts/client-routes.md)
- [X] T012 Rewrite routing in `apps/client/src/App.tsx` per contracts/client-routes.md (remove `/article/:id`, unknown paths → `/feed`), delete `apps/client/src/pages/Article.tsx`, `apps/client/src/fixtures/items.ts` and its test, update `apps/client/src/App.test.tsx` and `apps/client/src/pages/pages.test.tsx` first (FR-028)

**Checkpoint**: contract, database and data layer ready; app routes render placeholders inside the shell.

---

## Phase 3: User Story 1 - Read the live feed (P1) 🎯 MVP

**Goal**: A signed-in reader sees news and newsletters newest first in Kinds cards with unread marks, paging, day headings, an unread count and new-item checks.

**Independent Test**: Demo backend and stubbed Supabase: feed shows mixed kinds in order with the right unread marks in light, dark and e-ink; scrolling loads older items; a new item shows the "N new" pill.

- [X] T013 [P] [US1] Write failing tests in `apps/client/src/feed/useFeed.test.tsx` for paging, keeping position, unread total, polling every 2 minutes and on focus, "N new" pill logic, optimistic read and unread with the offline queue (FR-001 to FR-009, FR-025)
- [X] T014 [US1] Implement `apps/client/src/feed/useFeed.ts` to pass T013
- [X] T015 [P] [US1] Write failing tests in `apps/client/src/pages/Feed.test.tsx` for the header (title, unread count, updated time), item list with day headings, lead card, "N new" pill, infinite loading and an accessible name per item that includes read state (FR-004 to FR-008, FR-029)
- [X] T016 [US1] Implement `apps/client/src/pages/Feed.tsx` (+ `Feed.css` using only `--nr-*` tokens) to pass T015, matching `design/png/Phone-*.png` and `Desktop-*.png`
- [X] T017 [US1] Extend `apps/client/tests/support-supabase.ts` with `feed_items`, `rpc/feed_unread_counts`, `reader_item_state` stubs; write `apps/client/tests/ui/feed.spec.ts` (order, kinds, unread marks, pill, axe in three modes at both widths)
- [X] T018 [US1] Run the visual-qa skill on `/feed` in light, dark and e-ink at 390 and 1280 against the mockups; fix findings, each layout fix with a regression test in `apps/client/tests/ui/` (FR-026)

**Checkpoint**: MVP feed works with the demo backend and the stubbed Supabase.

---

## Phase 4: User Story 2 - Open an item (P1)

**Goal**: News opens in a new tab and is marked read; newsletters open sanitized in the frame; read state can be changed from the frame and the item menu; "Mark all read" with Undo.

**Independent Test**: Tap a news item (new tab opened, item read), tap a newsletter (frame with notice, no remote image request, read), Mark unread, item menu, Mark all read then Undo.

- [X] T019 [P] [US2] Write failing tests in `packages/ui/src/components/FeedItem/FeedItem.test.tsx` for `onMenu` (contextmenu, ContextMenu key, Shift+F10) and in `packages/ui/src/components/WebViewFrame/ImagePrompt.test.tsx` for state `'notice'`; implement in `FeedItem.tsx` and `ImagePrompt.tsx`; add the states to the snapshot pages in `packages/ui/src/snapshots/` (research R8, R9)
- [X] T020 [P] [US2] Write failing tests in `apps/client/src/feed/newsletterHtml.test.ts` (scripts, handlers, iframes, forms, meta and base removed; remote `img` replaced by the placeholder; `srcset`, CSS `url()` and 1×1 pixels removed; CSP meta and `<base target="_blank">` added), then implement `apps/client/src/feed/newsletterHtml.ts` with DOMPurify (FR-014, FR-015, research R4)
- [X] T021 [P] [US2] Write failing tests in `apps/client/src/feed/share.test.ts`, then implement `apps/client/src/feed/share.ts` (navigator.share, clipboard fallback with confirmation) (FR-017)
- [X] T022 [US2] Write failing tests in `apps/client/src/pages/Letter.test.tsx`, then implement `apps/client/src/pages/Letter.tsx`: `WebViewFrame` kind newsletter (stacked on phone, toolbar beside the list on desktop), sandboxed `iframe` `srcdoc`, notice, Mark unread, Share, Refresh, Back to Feed restoring scroll and filter, "no longer available" state (FR-010 to FR-015, FR-013)
- [X] T023 [US2] Write failing tests, then add opening to `apps/client/src/pages/Feed.tsx`: news via `window.open(url, '_blank', 'noopener,noreferrer')` then mark read, blocked pop-up keeps it unread with a status link; newsletter → `/feed/letter/:id` (FR-010, FR-016, research R5)
- [X] T024 [US2] Write failing tests, then add the item menu (sheet on phone, menu on desktop: Mark read/unread, Open in new tab or Open, Share) in `apps/client/src/pages/ItemMenu.tsx` and wire it in `Feed.tsx` (FR-011a)
- [X] T025 [US2] Write failing tests, then add "Mark all read" to the feed header with confirm naming the count, `mark_all_read` with `p_up_to` = newest shown feed time and the current filter, and an Undo status bar for 6 seconds calling `mark_items_unread` in `apps/client/src/pages/MarkAllRead.tsx` and `Feed.tsx` (FR-007a)
- [X] T026 [US2] Extend the stubs with `rpc/mark_all_read`, `rpc/mark_items_unread`, `newsletter_bodies`; write `apps/client/tests/ui/letter.spec.ts` (frame, no remote request, links target a new tab, axe) and `apps/client/tests/e2e/feed.spec.ts` (open news → read, newsletter → frame → Mark unread → back keeps place, item menu, Mark all read + Undo)
- [X] T027 [US2] Run the visual-qa skill on `/feed/letter/demo-letter-1`, the item menu and the Mark all read sheet in three modes and both widths; fix with regression tests (FR-026)

---

## Phase 5: User Story 3 - Sign in (P1)

**Goal**: Styled sign-in; signed-out readers redirected; signed-in readers skip it; failures explained.

**Independent Test**: Signed out → `/feed` redirects to `/sign-in`; sign-in page in three modes; cancelled sign-in message; signed in → `/sign-in` redirects to `/feed`.

- [X] T028 [P] [US3] Write failing tests in `apps/client/src/pages/signin.test.tsx` for the styled page (Google button, email link form with label, unverified-app note, message after a failed or cancelled return, redirect when signed in), then rewrite `apps/client/src/pages/SignIn.tsx` (+ CSS on tokens), dropping `bare.css` use (FR-020 to FR-022)
- [X] T029 [US3] Update `apps/client/tests/ui/auth-pages.spec.ts` and `apps/client/tests/e2e/auth.spec.ts` for the new sign-in and the redirects
- [X] T030 [US3] Run the visual-qa skill on `/sign-in` in three modes and both widths; fix with regression tests (FR-026)

---

## Phase 6: User Story 4 - Filter by source, Sources and Settings (P2)

**Goal**: Source filter in the header; read-only Sources list; Settings with sign-out and Gmail controls.

**Independent Test**: Choose an outlet (only its items, header names it, unread count matches), All sources returns; Sources list opens the filtered feed; Settings signs out and shows Gmail controls.

- [X] T031 [P] [US4] Write failing tests in `apps/client/src/pages/SourceFilter.test.tsx`, then implement `apps/client/src/pages/SourceFilter.tsx` (listbox: All sources plus each source with unread count, kind label) and wire the filter through `useFeed` and the URL query (FR-018, FR-019, data-model.md `Filter`)
- [X] T032 [P] [US4] Write failing tests in `apps/client/src/pages/Sources.test.tsx`, then implement `apps/client/src/pages/Sources.tsx` (outlets and newsletters groups, unread counts, each row opens the filtered feed) (FR-030, FR-031)
- [X] T033 [P] [US4] Write failing tests in `apps/client/src/pages/Settings.test.tsx`, then implement `apps/client/src/pages/Settings.tsx` with sign-out and the Gmail connect, reconnect and disconnect controls moved from the old sign-in page, using `Button` (FR-023, FR-031)
- [X] T034 [US4] Cover the filter, Sources and Settings in Playwright with axe (done in `apps/client/tests/ui/feed.spec.ts`, `a11y.spec.ts`, `auth-pages.spec.ts` and `e2e/navigation.spec.ts` instead of a separate `sources-settings.spec.ts`)
- [X] T035 [US4] Run the visual-qa skill on the filter, `/sources` and `/settings` in three modes and both widths; fix with regression tests (FR-026)

---

## Phase 7: User Story 5 - Loading, empty, error and offline states (P2)

**Goal**: Each state drawn as in the design system.

**Independent Test**: Force slow load, no items, filtered empty, server error, offline; check each in three modes.

- [X] T036 [US5] Write failing tests in `apps/client/src/pages/FeedStates.test.tsx`, then implement loading skeleton, empty, filtered-empty, error with Try again and offline notice in `apps/client/src/pages/FeedStates.tsx` using `EmptyState` and `ErrorState`; no empty flash before the first load (FR-024, FR-025)
- [X] T037 [US5] Write the feed states test (in `apps/client/tests/ui/feed.spec.ts`, "loading, empty, filtered-empty and error states") (each state via stubs, axe) and run the visual-qa skill on the states; fix with regression tests (FR-026)

---

## Phase 8: Polish and cross-cutting

- [X] T038 Update `design/` mockups and PNGs if the built screens changed what a screen shows (Chris's rule), and tell the coordinator so Chris gets a push alert
- [X] T039 Run `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm check:tooling`; coverage floors and changed-line coverage pass
- [X] T040 Run `pnpm gate snug` (0 errors), the Playwright suites with axe, then `pnpm gate qa-report --write`, fill in findings in `specs/023-client-feed/visual-qa/report.json` and commit
- [X] T041 Run `pnpm record:ui`, publish `.recordings/` as an artifact, comment the link and commit on PR 36 via REST, run `pnpm record:link`; send the coordinator the link and the visual QA report
- [ ] T042 Push, watch PR 36's checks with the watch-ci skill until CI summary passes on the head; then run `/speckit-converge`, do every convergence task, and mark the PR ready
- [X] T043 Walk through `quickstart.md` sections 1 to 4 and record results in it, including a timed first-screen load against the stubbed backend with a 300 ms server delay (SC-001)

---

## Dependencies & Execution Order

- Setup (T001, T002) → Foundational (T003 → T005 after T004; T006 to T010 in parallel after T004; T011 → T012).
- US1 (T013 to T018) needs Foundational. US2 needs US1's Feed page. US3 needs only Foundational (T011, T012). US4 needs US1. US5 needs US1.
- Polish after all stories.

## Parallel examples

- Foundational: T006, T007, T008, T010 (different files).
- US2: T019, T020, T021 together, then T022 to T025.
- US4: T031, T032, T033 together.

## Implementation strategy

MVP = Phases 1 to 3 (live feed with the demo backend and the stubbed Supabase). Then US2 and US3 (P1), then US4 and US5. Visual QA runs at the end of each story, not only at the end.

## Phase 9: Convergence

- [X] T044 Add manual refresh to the feed: pull to refresh on touch and a refresh control in the feed header on desktop, both running the new-items check, with unit and Playwright tests, and add the control to the mockups (`apps/client/src/pages/Feed.tsx`, `apps/client/src/feed/useFeed.ts`) per FR-009 (partial)
- [X] T045 Add new items at once, without the pill, when the reader is at the top of the list, keeping the list still when scrolled down (`apps/client/src/pages/Feed.tsx`) per FR-009 (partial)
- [X] T046 List only sources that have items in the reader's feed in the source filter (outlets with no items stay on Sources only): return an item total from `feed_unread_counts` with a database test, and filter on it in `apps/client/src/pages/SourceFilter.tsx` per FR-019 (partial)
