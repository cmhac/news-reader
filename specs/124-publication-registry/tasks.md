# Tasks: Publication registry

**Input**: Design documents from `/specs/124-publication-registry/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/

**Tests**: Required by the constitution (VI) and FR-036. Write each test first and see it fail.

**Format**: `[ID] [P?] [Story] Description`. `[P]` means it touches other files and waits for nothing unfinished.

Short paths: `news/` is `services/news/bluesky/src/news_reader_news_bluesky/`, `news-tests/` is `services/news/bluesky/tests/`, `admin/` is `apps/client/src/pages/admin/`.

## Phase 1: Setup

- [ ] T001 Merge `main` after spec 123 is in, then list in `specs/124-publication-registry/research.md` the names of its service table, its own-or-general field and every `on_domain` check it added
- [ ] T002 [P] Add `websockets` 17.4 to `services/news/bluesky/pyproject.toml` and refresh `uv.lock`
- [ ] T003 [P] Write the reviewed list of general sites (video, social networks, podcast hosts, stores, forms, ticketing) in `packages/contracts/data/general-sites.json`, with a check of its form in `packages/contracts/tests/`
- [ ] T004 [P] Save stream events for every case in FR-036, with made-up account IDs and wording, in `news-tests/fixtures/shares/`
- [ ] T005 [P] Write the shared rule cases (subdomain, whole path parts, longest wins, left out, ties) in `packages/contracts/fixtures/domain-rule-cases.json`

## Phase 2: Foundation (blocks every story)

- [ ] T006 Write the database test for all new tables in `supabase/tests/database/<n>_publication_registry.test.sql`: closed to readers, uniqueness, main-domain trigger, settings row per outlet, existing outlets and items carried over
- [ ] T007 Add the schemas for the enums and tables in `packages/contracts/schemas/`, with fixtures, raised versions and `pnpm gate contracts --write`. Constraints: `data-model.md` `source_domains.host`, `source_domains.section`, `source_domains.belongs`, `source_domains.added_by`, `source_settings.shared_links`, `source_settings.share_minimum`, `source_link_counts.host`, `ignored_domains.host`, `shared_stories.url`, `shared_stories.state`, `shared_stories.people`, `story_sharers.sharer`, `story_pictures.cid`, `item_routes.route`, `shared_reads.read_through`, `source_accounts.links_counted_at`
- [ ] T008 Create the tables, triggers and carried-over rows in `supabase/migrations/<time>_publication_registry.sql`, with the same `data-model.md` fields as T007
- [ ] T009 [P] Test then write the rule matcher in `news/rules.py`, using `packages/contracts/fixtures/domain-rule-cases.json` (R3)

**Checkpoint**: existing passes behave exactly as before.

## Phase 3: User Story 1 - Say which addresses belong to an outlet (P1)

**Goal**: domain rules decide which official posts are kept, and administrators edit them.

**Independent test**: add `hcn.org` to High Country News; an official post that links there adds a story.

- [ ] T010 [P] [US1] Test in `news-tests/test_bsky_rules_ingest.py`: extra domain, section owned by another outlet, left-out address, paused owner, keep other sites, account proof still on the main domain
- [ ] T011 [US1] Extend the database test: `admin_source_domains`, `admin_add_domain` (pasted address, duplicate names the owner), `admin_remove_domain` (not the main one), `admin_set_keep_other_sites`, refused for non-administrators
- [ ] T012 [US1] Write those functions and the wider `admin_sources` in the migration (`contracts/admin-api.md`)
- [ ] T013 [US1] Load rules and settings in `news/store.py` and use `news/rules.py` in `news/ingest.py` in place of every `on_domain` check that decides what is kept, spec 123's included
- [ ] T014 [P] [US1] Add the calls to `apps/client/src/data/adminApi.ts` and sample data to `apps/client/src/data/demoAdmin.ts`, with tests
- [ ] T015 [US1] Run the `ui-copy` skill for all text in this feature's screens before writing any
- [ ] T016 [US1] Build the Domains section and Add domain screen in `admin/Domains.tsx`, `admin/AddDomain.tsx` and `admin/OutletDetail.tsx`, with `apps/client/tests/ui/admin-registry.spec.ts` (axe, three modes, phone and desktop)

**Checkpoint**: usable alone.

## Phase 4: User Story 2 - Suggested domains (P1)

**Goal**: frequent unknown addresses are offered; nothing applies by itself.

**Independent test**: add The Athletic; `nytimes.com/athletic` is offered and nothing is saved before Add outlet.

- [ ] T017 [P] [US2] Test then write link counting in `news/suggest.py`: host and first section, date sections, general sites, known short links, covered links in the "other" row, no repeats from re-reads
- [ ] T018 [US2] Extend the database test and write `count_source_links`, `admin_domain_suggestions` (3 posts, 5%, section when shared, other outlets', ignored) and `admin_ignore_domain` in the migration
- [ ] T019 [US2] Count new official links in `news/ingest.py`, and once per account its newest 300 posts, at most 5 accounts per pass, marked by `data-model.md` `source_accounts.links_counted_at`
- [ ] T020 [P] [US2] Test then write `apps/client/src/data/domainRules.ts` for Add outlet, using the shared rule cases
- [ ] T021 [US2] Show suggestions in `admin/Domains.tsx`, other domains unselected in `admin/AddOutlet.tsx`, and the flag under Needs attention in `admin/OutletsTab.tsx` and `admin/format.ts`; extend the UI test. If saving a chosen domain fails, the new outlet is removed, as with accounts today

## Phase 5: User Story 3 - Trial (P2)

**Goal**: shares are counted and shown; no feed changes.

**Independent test**: replay the saved events with an outlet on trial; Admin lists its stories and no item is added.

- [ ] T022 [P] [US3] Test then write `news/dated.py` (R8 forms, month alone is no date, impossible dates)
- [ ] T023 [P] [US3] Test then write `news/headline.py` (endings, outlet name, quotes, case)
- [ ] T024 [P] [US3] Test then write `news/stream.py` against a local stand-in server: host check before decoding, resume, 24-hour limit, gap, 120-second stop, silence, second server
- [ ] T025 [US3] Extend the database test and write `record_shares`, `prune_shares`, `admin_set_shared_links`, `admin_shared_counts`, `admin_shared_stories` in the migration: one count per person, over 30 a day, 7-day deletion also when off, total kept, stories the outlet posted left out. Fields: `data-model.md` `shared_stories.people`, `shared_stories.state`, `story_sharers.sharer`, `source_settings.share_minimum`
- [ ] T026 [US3] Write `news/shares.py` and call it from `news/ingest.py` after counts, following `contracts/shared-reading.md`; test missing key, crash before saving the position, two passes at once, and that a failure leaves accounts and run status alone
- [ ] T027 [US3] Extend `news-tests/test_bsky_allowed_hosts.py`: the two stream servers are allowed, strangers' short links go only to outlets' own services, no publisher is asked, and no account ID, handle or post text reaches the database or the printed report
- [ ] T028 [P] [US3] Add `SHARER_KEY` with `generateValue` to `news-ingest-dev` and `news-ingest-prod` in `render.yaml`, and to the redacted values in `news/cli.py`
- [ ] T029 [US3] Build the Shared links section and stories screen in `admin/SharedLinks.tsx` and `admin/SharedStories.tsx`; extend the UI test (trial, minimum changes the list at once, empty first day)

## Phase 6: User Story 4 - Stories people are sharing (P2)

**Goal**: stories that qualify appear once, by the time of the first share.

**Independent test**: replay three people sharing one story with the outlet on; one story appears at the first share's time.

- [ ] T030 [US4] Extend the database test: third share adds once, headlines disagree, old story, undated, trial story over two days old, already posted story unchanged, removed story, later official post replaces wording and picture and keeps the time, feed order the same at 5 and 95 shares
- [ ] T031 [US4] Write `ready_stories`, `add_shared_stories`, `fill_story_pictures` and the new `ingest_news_posts` in the migration, with `item_routes` (`data-model.md` `item_routes.route`)
- [ ] T032 [US4] Choose pictures and add stories in `news/shares.py`, with Chris's answer on pictures (R7); test most common, tie, none, and filled later
- [ ] T033 [US4] Write Chris's picture answer into `specs/124-publication-registry/spec.md` (FR-021, FR-024, FR-025, SC-008), `README.md`, and the mockups if they change
- [ ] T034 [P] [US4] Add the shared-links text to `apps/client/src/pages/Privacy.tsx`, with its test
- [ ] T035 [P] [US4] Amend principle VIII in `.specify/memory/constitution.md` with the `speckit-constitution` skill (4.4.0)

## Phase 7: User Story 5 - See and undo (P3)

**Goal**: Admin shows whether reading works and can take a story out.

**Independent test**: remove a shared story; it goes for every reader and more shares don't bring it back.

- [ ] T036 [US5] Extend the database test and write `admin_remove_shared_story`, `admin_shared_reading`, `admin_run_shares` in the migration
- [ ] T037 [US5] Save each pass's result in `shared_reads` from `news/shares.py`, and print counts in `news/report.py` (`data-model.md` `shared_reads.read_through`)
- [ ] T038 [US5] Add Remove story in `admin/SharedStories.tsx`, the single notice and modes in `admin/OutletsTab.tsx`, the card in `admin/RunDetail.tsx`, and "not read" in `admin/format.ts`; extend the UI test

## Phase 8: Finish

- [ ] T039 Run a dry pass against the live stream for ten minutes of posts and for 24 hours, and note time and memory in `specs/124-publication-registry/research.md`
- [ ] T040 [P] Update the status in `specs/018-bluesky-news-ingest/README.md` and `specs/078-admin-section/README.md`, and the commands in `CLAUDE.md`
- [ ] T041 Compare every screen with the mockups using the `visual-qa` skill; write `specs/124-publication-registry/visual-qa/report.json`
- [ ] T042 Complete the copy review in `specs/124-publication-registry/ui-copy/`
- [ ] T043 Run `/speckit-converge` until nothing is left, push once, publish the recording, watch the checks, mark the pull request ready

## Dependencies

- T001 blocks T006 onward, except T009. T002 to T005, T009, T022, T023 and T024 can be built before spec 123 lands.
- Stories run in order. US2 needs US1's rules. US4 needs US3's counts. US5 needs US4.
- T032 to T034 need Chris's answer on pictures.
- The Privacy text (T034) ships in the same release, before any outlet can be turned on.

## In parallel

- Before spec 123: T002, T003, T004, T005, then T009, T022, T023, T024.
- In US1: T010 with T014. In US2: T017 with T020.

## Strategy

US1 and US2 fix dropped stories without the stream. US3 adds counting with no change to any feed. US4 and US5 finish it. All ship in one pull request, with every outlet off.
