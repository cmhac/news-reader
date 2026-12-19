---

description: "Task list for spec 111: first big picture as a newsletter's featured picture"
---

# Tasks: First big picture as a newsletter's featured picture

**Input**: Design documents in `specs/111-first-big-newsletter-image/` (plan.md, spec.md, research.md, data-model.md, contracts/database.md, quickstart.md)

**Tests**: Required (constitution VI): every test task comes before the code it covers, and changed lines need 100% coverage.

**Organization**: By user story. US1 and US2 share one function (`choose`), so they are built together; US3 is the fallback tier; the re-check (spec FR-007) is its own phase.

## Format: `[ID] [P?] [Story] Description`

## Phase 1: Setup

- [x] T001 Run the baseline: `uv run pytest services/gmail/newsletters -q -k "featured or featuring or shared_fixtures"` and `pnpm --filter @news-reader/client test -- approvalFetch` pass before any change (record the counts in the thread)

## Phase 2: Foundational (shared constants)

- [x] T002 In `services/gmail/newsletters/src/news_reader_gmail_newsletters/featured.py` add `BIG_WIDTH = 800` and `BIG_HEIGHT = 400` next to `MIN_WIDTH`/`MIN_HEIGHT`, export them, and update the module docstring to describe the two tiers (data-model.md constants table)
- [x] T003 [P] In `apps/client/src/gmail/approvalFetch/featured.ts` add `BIG_WIDTH`/`BIG_HEIGHT` with the same values and update the file comment

## Phase 3: User Story 1 - the card shows the first good picture (P1) and User Story 2 - small pictures never chosen (P1)

**Goal**: The first picture in reading order that is at least 800 × 400 with a shape between 3:1 and 1:2 is the featured picture, whatever later pictures are bigger.

**Independent Test**: A letter with a pixel, a 600 × 90 masthead, a 900 × 500 photo, then an 1800 × 1200 photo features the 900 × 500 photo.

- [x] T004 [US1] Tests first in `services/gmail/newsletters/tests/test_nl_featured.py`: first big picture wins over a later bigger one (Buffett case); the same address twice counts once at its first position; exactly 800 × 400 qualifies, 799 × 400 and 800 × 399 do not (US2); 800 × 267 (3:1) is too wide for height 400 so it is not big; a 1200 × 400 qualifies; a 900 × 1801 is too tall; a big pixel-sized or banner picture is skipped (US2)
- [x] T005 [US1] Add letters to `services/gmail/newsletters/tests/fixtures/featured/letters.json`: "small lead, bigger later" (expects the lead), "big lead then collage-sized ties" (expects the lead only), and "banner then big photo" (expects the photo), with `kind` labels as the file already uses
- [x] T006 [US1] Implement tier 1 in `featured.py`: a `big(width, height)` check (`BIG_WIDTH`, `BIG_HEIGHT`, shape window) and `choose` returning `[first big]` before anything else; keep the de-duplication of repeated pictures; do not touch the fallback yet
- [x] T007 [P] [US1] Tests first in `apps/client/src/gmail/approvalFetch/rules.test.ts` for the same cases as T004, then port tier 1 to `apps/client/src/gmail/approvalFetch/featured.ts` (`choose`)
- [x] T008 [US1] Early-stop measuring. Tests first in `services/gmail/newsletters/tests/test_nl_sync.py` (the worker's fake measurer lives there): `feature_letter` asks the measurer for remote pictures in reading order in groups of 3 and stops asking after the first group that has a big picture; pictures sent in the email never trigger a request; a letter with no big picture measures all its candidates (up to `MAX_REMOTE`). Then implement in `featuring.py`

**Checkpoint**: the worker and the in-app copy pick the first big picture.

## Phase 4: User Story 3 - letters with no big picture keep today's rule (P1)

**Goal**: If nothing reaches 800 × 400, the spec 044 rule applies unchanged (at least 300 × 150, largest area, collage of up to 3 exact ties), and never overrides a big picture.

**Independent Test**: Pictures 600 × 300, 500 × 250, 320 × 160 give the 600 × 300 one; three 640 × 320 pictures give a collage of three.

- [x] T009 [US3] Tests first in `test_nl_featured.py`: the existing largest-area, collage-of-three, not-a-tie, and nothing-qualifies tests keep passing for letters with no big picture; a letter with a big picture and a fallback collage elsewhere returns only the big picture; a letter whose only candidates are under 300 × 150 returns nothing
- [x] T010 [US3] Implement tier 2 in `featured.py` as `choose`'s second step (existing `qualifies`, area and tie logic), only when tier 1 found nothing
- [x] T011 [P] [US3] Tests first in `rules.test.ts`, then port tier 2 in `apps/client/src/gmail/approvalFetch/featured.ts`
- [x] T012 [US3] Regenerate `services/gmail/newsletters/tests/fixtures/featured-cases.json` with `write_all` from `tests/test_shared_fixtures.py` and check that `test_featured_fixture_matches_this_worker` and `sharedFixtures.test.ts` pass (the shared fixture proves the two implementations agree)

## Phase 5: Re-choosing existing letters (spec FR-007)

**Goal**: The last 30 days of stored letters are re-chosen once under the new rule, and a re-choice replaces the old rows.

**Independent Test**: A letter checked under the old rule is listed by the catch-up again after the migration function runs, and saving a new choice leaves only the new rows.

- [x] T013 Tests first in `services/gmail/newsletters/tests/test_nl_store.py`: `save_featured` deletes the letter's earlier `newsletter_featured_images` rows before inserting, still marks the letter checked when nothing is chosen, and with nothing chosen leaves no old rows
- [x] T014 Implement the delete in `store.py` `save_featured` (and the in-memory fake used by the tests, `tests/gmail_fakes.py`)
- [x] T015 [P] pgTAP test `supabase/tests/database/40_featured_image_recheck.test.sql` first: only the service role can execute `featured_image_recheck`; letters with `feed_time` inside the window get `featured_checked_at = null`, older ones do not; the function returns the count; a second call returns 0 for already-null rows (contracts/database.md)
- [x] T016 Migration `supabase/migrations/20261219220000_featured_image_recheck.sql`: create `public.featured_image_recheck(p_since timestamptz) returns integer` (security definer, empty search path, revoke from public/anon/authenticated, grant to service role), and `select public.featured_image_recheck(now() - interval '30 days');`. Check the timestamp is after the newest file in `supabase/migrations`
- [x] T017 Run `pnpm gate migration-tests` and `pnpm gate contracts --check --base origin/main` (no contract files change)

## Phase 6: Polish and finish

- [x] T018a Visual QA (CLAUDE.md, apps/client changed): run the `visual-qa` skill on the feed with featured newsletter pictures (demo letters in light, dark and e-ink), run `pnpm gate snug`, write `specs/111-first-big-newsletter-image/visual-qa/report.json` with `pnpm gate qa-report --write` and fill its findings; run it again after any later change to `apps/client`
- [ ] T018b Recording: `pnpm record:ui` after the last frontend commit, publish `.recordings/` as an artifact with `publish_files`, comment the link and commit on the PR through the REST API, then `pnpm record:link <link>`
- [x] T018 Run the full worker suite and client approval-fetch suite with coverage; changed lines must be 100%
- [x] T019 Update `specs/044-newsletter-featured-images/README.md` status line to say spec 111 replaced the choosing rule; update this spec's README status
- [x] T020 `/speckit-converge`, implement every convergence task, tick finished tasks here, refresh this spec's README status, update project memory note `first-big-newsletter-image-feature.md`
- [ ] T021 Push once, watch CI until the CI summary passes on the final head, mark the PR ready only with the recording link comment present, and tell Chris the dev check steps from `quickstart.md` (the worker must run after the deploy)

## Dependencies

T002/T003 before Phase 3. In Phase 3, T004, T005 before T006; T007 after T003; T008 after T006. Phase 4 after Phase 3 (same `choose`). T012 after T006, T010, T011. Phase 5 is independent of Phases 3 and 4 except T018. T016 after T015.

## Parallel examples

- T003, T007 (client) alongside T004 to T006 (worker).
- T013/T014 (worker store) alongside T015/T016 (database).

## Implementation strategy

MVP is Phase 3 (first big picture) plus Phase 4 (fallback), since tier 1 without the fallback would take pictures away from about 11% of letters. Phase 5 follows so existing letters are fixed.
