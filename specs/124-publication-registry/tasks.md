# Tasks: Publication registry

**Input**: Design documents from `/specs/124-publication-registry/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/

**Tests**: Required by the constitution (VI) and FR-036. Write each test first and see it fail.

**Format**: `[ID] [P?] [Story] Description`. `[P]` means it touches other files and waits for nothing unfinished.

Short paths: `news/` is `services/news/bluesky/src/news_reader_news_bluesky/`, `news-tests/` is `services/news/bluesky/tests/`, `admin/` is `apps/client/src/pages/admin/`.

## Phase 1: Setup

- [X] T001 Merge `main` after spec 123 is in, then list in `specs/124-publication-registry/research.md` the names of its service table, its own-or-general field and every `on_domain` check it added
- [X] T002 [P] Add `websockets` 17.4 to `services/news/bluesky/pyproject.toml` and refresh `uv.lock`
- [X] T003 [P] Write the reviewed list of general sites (video, social networks, podcast hosts, stores, forms, ticketing) in `packages/contracts/data/general-sites.json`, with a check of its form in `packages/contracts/tests/`
- [X] T004 [P] Save the kinds of stream record FR-036 needs, with made-up accounts and wording, in `news-tests/fixtures/shares.json`; T026 and T032 combine them into its cases
- [X] T005 [P] Write the shared rule cases (subdomain, whole path parts, longest wins, left out, ties) in `packages/contracts/fixtures/domain-rule-cases.json`

## Phase 2: Foundation (blocks every story)

- [X] T006 Write the database test for all new tables in `supabase/tests/database/<n>_publication_registry.test.sql`: closed to readers, uniqueness, main-domain trigger, settings row per outlet, existing outlets and items carried over
- [X] T007 Add the schemas for the enums and tables in `packages/contracts/schemas/`, with fixtures, raised versions and `pnpm gate contracts --write`. Constraints: `data-model.md` `source_domains.host`, `source_domains.section`, `source_domains.belongs`, `source_domains.added_by`, `source_settings.shared_links`, `source_settings.share_minimum`, `source_link_counts.host`, `ignored_domains.host`, `shared_stories.url`, `shared_stories.state`, `shared_stories.people`, `story_sharers.sharer`, `story_pictures.cid`, `item_routes.route`, `shared_reads.read_through`, `source_accounts.links_counted_at`
- [X] T008 Create the tables, triggers and carried-over rows in `supabase/migrations/<time>_publication_registry.sql`, with the same `data-model.md` fields as T007
- [X] T009 [P] Test then write the rule matcher in `news/rules.py`, using `packages/contracts/fixtures/domain-rule-cases.json` (R3)

**Checkpoint**: existing passes behave exactly as before.

## Phase 3: User Story 1 - Say which addresses belong to an outlet (P1)

**Goal**: domain rules decide which official posts are kept, and administrators edit them.

**Independent test**: add `hcn.org` to High Country News; an official post that links there adds a story.

- [X] T010 [P] [US1] Test in `news-tests/test_bsky_rules_ingest.py`: extra domain, section owned by another outlet, left-out address, paused owner, keep other sites, account proof still on the main domain
- [X] T011 [US1] Extend the database test: `admin_source_domains`, `admin_add_domain` (pasted address, duplicate names the owner), `admin_remove_domain` (not the main one), `admin_set_keep_other_sites`, refused for non-administrators
- [X] T012 [US1] Write those functions and the wider `admin_sources` in the migration (`contracts/admin-api.md`)
- [X] T013 [US1] Load rules and settings in `news/store.py` and use `news/rules.py` in `news/ingest.py` in place of every `on_domain` check that decides what is kept, spec 123's included
- [X] T014 [P] [US1] Add the calls to `apps/client/src/data/adminApi.ts` and sample data to `apps/client/src/data/demoAdmin.ts`, with tests
- [X] T015 [US1] Run the `ui-copy` skill for all text in this feature's screens before writing any
- [X] T016 [US1] Build the Domains section and Add domain screen in `admin/Domains.tsx`, `admin/AddDomain.tsx` and `admin/OutletDetail.tsx`, with `apps/client/tests/ui/admin-registry.spec.ts` (axe, three modes, phone and desktop)

**Checkpoint**: usable alone.

## Phase 4: User Story 2 - Suggested domains (P1)

**Goal**: frequent unknown addresses are offered; nothing applies by itself.

**Independent test**: add The Athletic; `nytimes.com/athletic` is offered and nothing is saved before Add outlet.

- [X] T017 [P] [US2] Test then write link counting in `news/suggest.py`: host and first section, date sections, general sites, known short links, covered links in the "other" row, no repeats from re-reads
- [X] T018 [US2] Extend the database test and write `count_source_links`, `admin_domain_suggestions` (3 posts, 5%, section when shared, other outlets', ignored) and `admin_ignore_domain` in the migration
- [X] T019 [US2] Count new official links in `news/ingest.py`, and once per account its newest 300 posts, at most 5 accounts per pass, marked by `data-model.md` `source_accounts.links_counted_at`
- [X] T020 [P] [US2] Test then write `apps/client/src/data/domainRules.ts` for Add outlet, using the shared rule cases
- [X] T021 [US2] Show suggestions in `admin/Domains.tsx`, other domains unselected in `admin/AddOutlet.tsx`, and the flag under Needs attention in `admin/OutletsTab.tsx` and `admin/format.ts`; extend the UI test. If saving a chosen domain fails, the new outlet is removed, as with accounts today

## Phase 5: User Story 3 - Trial (P2)

**Goal**: shares are counted and shown; no feed changes.

**Independent test**: replay the saved events with an outlet on trial; Admin lists its stories and no item is added.

- [X] T022 [P] [US3] Test then write `news/dated.py` (R8 forms, month alone is no date, impossible dates)
- [X] T023 [P] [US3] Test then write `news/headline.py` (endings, outlet name, quotes, case)
- [X] T024 [P] [US3] Test then write `news/stream.py` against a local stand-in server: resume, time limit, silence, second server
- [X] T025 [US3] Extend the database test and write `record_shares`, `prune_shares`, `admin_set_shared_links`, `admin_shared_counts`, `admin_shared_stories` in the migration: one count per person, over 30 a day, 7-day deletion also when off, total kept, stories the outlet posted left out. Fields: `data-model.md` `shared_stories.people`, `shared_stories.state`, `story_sharers.sharer`, `source_settings.share_minimum`
- [X] T026 [US3] Write `news/shares.py` and call it from `news/ingest.py` after counts, following `contracts/shared-reading.md`; test the 24-hour limit, a gap, a missing key, crash before saving the position, two passes at once, and that a failure leaves accounts and run status alone
- [X] T027 [US3] Extend `news-tests/test_bsky_allowed_hosts.py`: the two stream servers are allowed, strangers' short links go only to outlets' own services, no publisher is asked, and no account ID, handle or post text reaches the database or the printed report
- [X] T028 [P] [US3] Add `SHARER_KEY` with `generateValue` to `news-ingest-dev` and `news-ingest-prod` in `render.yaml`, and to the redacted values in `news/cli.py`
- [X] T029 [US3] Build the Shared links section and stories screen in `admin/SharedLinks.tsx` and `admin/SharedStories.tsx`; extend the UI test (trial, minimum changes the list at once, empty first day)

## Phase 6: User Story 4 - Stories people are sharing (P2)

**Goal**: stories that qualify appear once, by the time of the first share.

**Independent test**: replay three people sharing one story with the outlet on; one story appears at the first share's time.

- [X] T030 [US4] Extend the database test: third share adds once, headlines disagree, old story, undated, trial story over two days old, already posted story unchanged, removed story, later official post replaces wording and picture and keeps the time, feed order the same at 5 and 95 shares
- [X] T031 [US4] Write `ready_stories`, `add_shared_stories`, `fill_story_pictures` and the new `ingest_news_posts` in the migration, with `item_routes` (`data-model.md` `item_routes.route`)
- [X] T032 [US4] Choose pictures and add stories in `news/shares.py`, linking to Bluesky's copy (R7); test most common, tie, none, and filled later
- [X] T033 [US4] Write Chris's picture answer into `specs/124-publication-registry/spec.md` (FR-021, FR-024, FR-025, SC-008), `README.md`, and the mockups if they change
- [X] T034 [P] [US4] Add the shared-links text to `apps/client/src/pages/Privacy.tsx`, with its test
- [X] T035 [P] [US4] Amend principle VIII in `.specify/memory/constitution.md` with the `speckit-constitution` skill (4.4.0)

## Phase 7: User Story 5 - See and undo (P3)

**Goal**: Admin shows whether reading works and can take a story out.

**Independent test**: remove a shared story; it goes for every reader and more shares don't bring it back.

- [X] T036 [US5] Extend the database test and write `admin_remove_shared_story`, `admin_shared_reading`, `admin_run_shares` in the migration
- [X] T037 [US5] Save each pass's result in `shared_reads` from `news/shares.py`, and print counts in `news/report.py` (`data-model.md` `shared_reads.read_through`)
- [X] T038 [US5] Add Remove story in `admin/SharedStories.tsx`, the single notice and modes in `admin/OutletsTab.tsx`, the card in `admin/RunDetail.tsx`, and "not read" in `admin/format.ts`; extend the UI test

## Phase 8: Finish

- [X] T039 Run a dry pass against the live stream for ten minutes of posts and for 24 hours, and note time and memory in `specs/124-publication-registry/research.md`
- [X] T040 [P] Update the status in `specs/018-bluesky-news-ingest/README.md` and `specs/078-admin-section/README.md`, and the commands in `CLAUDE.md`
- [X] T041 Compare every screen with the mockups using the `visual-qa` skill; write `specs/124-publication-registry/visual-qa/report.json`
- [X] T042 Complete the copy review in `specs/124-publication-registry/ui-copy/`
- [X] T043 Run `/speckit-converge` until nothing is left, push once, publish the recording, watch the checks, mark the pull request ready

## Phase 9: Always on, and set up at the merge (Chris, Dec 27)

- [X] T044 Remove the off, trial and on setting: `supabase/migrations/20261227200000_publication_registry.sql`, `packages/contracts/schemas/source-settings.schema.json`, `news/shares.py`, `news/store.py`, `apps/client/src/pages/admin/SharedLinks.tsx` and `SharedStories.tsx`, with their tests (FR-012, FR-013)
- [X] T045 Check each existing outlet's links of the past 30 days, and note the domains, what was left out and the expected stories in `specs/124-publication-registry/research.md` (FR-037)
- [X] T046 Read an account a week back until its first count is done, only count after that reading worked, and start the first shared reading 24 hours back in `news/ingest.py` and `news/shares.py`, tests first (FR-037)
- [X] T047 Turn on "Keep links to other sites" for Longreads in the migration (FR-037)
- [X] T048 Add clear domains by themselves: `add_clear_domains` in the migration, platforms by kind in `packages/contracts/data/general-sites.json`, `news/suggest.py`, `news/ingest.py`, `news/store.py`, `news/report.py`, tests first (FR-008 to FR-010, FR-038, `data-model.md` `source_domains.added_by`)
- [X] T049 Say "Added automatically" in `admin/Domains.tsx`, start clear domains selected in `admin/AddOutlet.tsx` and ignore deselected ones, with tests (FR-011, FR-038)
- [X] T050 Run the rule on real posts of the 10 existing outlets and 78 others, and note the results in `specs/124-publication-registry/research.md` (SC-002)
- [X] T051 Update the mockups, Playwright checks, visual review, copy review and recording for the changed screens
- [X] T052 Start a newly added account with its past 7 days in `news/ingest.py` and `news/store.py`, tests first (FR-039)

## Dependencies

- T001 blocks T006 onward, except T009. T002 to T005, T009, T022, T023 and T024 can be built before spec 123 lands.
- Stories run in order. US2 needs US1's rules. US4 needs US3's counts. US5 needs US4.
- The Privacy text (T034) ships in the same release, because every outlet uses shared links from the first pass.

## In parallel

- Before spec 123: T002, T003, T004, T005, then T009, T022, T023, T024.
- In US1: T010 with T014. In US2: T017 with T020.

## Strategy

US1 and US2 fix dropped stories without the stream. US3 adds counting with no change to any feed. US4 and US5 finish it. All ship in one pull request.
