# Tasks: Skip unusable link-preview headlines

**Input**: [spec.md](spec.md), [plan.md](plan.md), [research.md](research.md), [data-model.md](data-model.md), [quickstart.md](quickstart.md)

**Tests**: Required before the code they cover (constitution VI). Python paths are under `services/news/bluesky/`.

## Phase 1: Setup

- [x] T001 Build the two real Longreads cards (address-only title with empty description; "Client Challenge" with its description) and look-alike real headlines in the tests from the existing recorded cards, inline in services/news/bluesky/tests/test_bsky_titles.py, test_bsky_posts.py and test_bsky_shares.py, with no handles, account IDs or post text

## Phase 2: User Story 1, no junk headlines in the feed (P1)

**Goal**: no story from an address-only or bot-check title, on both paths. **Independent test**: the two fixture cards produce no story and no sharer count.

- [x] T002 [US1] Write failing tests for `unusable_title` (address with and without scheme, trailing slash or spaces, each bot-check phrase) in services/news/bluesky/tests/test_bsky_titles.py (FR-001, FR-002, FR-003)
- [x] T003 [US1] Write failing tests that `parse_post` returns the invalid-card skip for both fixture cards and still accepts a normal card, in services/news/bluesky/tests/test_bsky_posts.py (FR-001, FR-002, FR-005)
- [x] T004 [US1] Write failing tests that a public post with either fixture card makes no share and that a normal one still does, in services/news/bluesky/tests/test_bsky_shares.py (FR-004, FR-005)
- [x] T005 [US1] Write a failing ingest test that a skipped post leaves an existing story's headline, description and image unchanged and adds to the run report's invalid-card count, in services/news/bluesky/tests/test_bsky_ingest.py (FR-005, FR-006)
- [x] T006 [US1] Add `unusable_title` and the single `BOT_CHECK_TITLES` list in services/news/bluesky/src/news_reader_news_bluesky/titles.py (FR-001, FR-002, FR-003)
- [x] T007 [US1] Call it from `parse_post` in services/news/bluesky/src/news_reader_news_bluesky/posts.py and from `Shares._share` in services/news/bluesky/src/news_reader_news_bluesky/shares.py (FR-004, FR-005)

## Phase 3: User Story 2, real headlines are never lost (P1)

**Goal**: only whole-title matches are skipped. **Independent test**: look-alike headlines are ingested on both paths.

- [x] T008 [US2] Add tests that headlines containing a bot-check phrase or starting with an address but with more words are kept, in services/news/bluesky/tests/test_bsky_titles.py, test_bsky_posts.py and test_bsky_shares.py (FR-003, spec edge cases)

## Phase 4: Polish

- [x] T009 Run `pnpm lint`, `pnpm typecheck`, `pnpm test` for the bluesky package and `pnpm check:tooling`; confirm 100% coverage on new and changed lines
- [x] T010 Final bookkeeping: tick these tasks, set the status in specs/140-skip-unusable-link-titles/README.md, and no screen or interface text changed, so no recording or copy review is needed

## Dependencies

T001 before T002 to T005. T002 to T005 (tests, parallel, different files) before T006 and T007. T008 after T007. T009 and T010 last.

## Implementation strategy

One small change; both user stories ship together. After merge and a successful dev ingest pass, delete the two known Longreads rows by hand (quickstart step 3).
