---

description: "Task list for spec 044, newsletter featured images in the feed"
---

# Tasks: Newsletter featured images in the feed

**Input**: Design documents from `/specs/044-newsletter-featured-images/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/, quickstart.md

**Tests**: Required by the constitution (VI): each test task comes before the code it covers.

**Organization**: Tasks are grouped by user story. US1 and US3 are both P1; US3's rule (pictures only for always-load senders) is built into the same worker and view code as US1, so it follows US1 directly.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (US1–US4)

## Phase 1: Setup

- [X] T001 Write `.specify/feature.json` (already done by specify), run `pnpm install`, start Docker and `supabase start` for database tests (see memory gotchas), set `PW_CHROMIUM_PATH` only for pushes

---

## Phase 2: Foundational (contract and database)

**Purpose**: the shared data every story reads. Blocks all stories.

- [X] T002 [P] Write the schema test cases first: fixtures for `newsletter-featured-image` (valid url row, valid image_id row, width 299, height 149, position 4 and a non-http url rejected; "both set" and shape are database checks, covered by T005), `newsletter-image` with width/height, `newsletter-body` with featured_checked_at, `feed-entry` with featured_images (null, 1, 3, 4 rejected) in `packages/contracts/tests/` and `packages/contracts-py/tests/`
- [X] T003 Add `packages/contracts/schemas/newsletter-featured-image.schema.json` per data-model.md `newsletter_featured_images.id`, `.item_id`, `.owner_id`, `.position`, `.url`, `.image_id`, `.width`, `.height`, `.created_at` (x-version 1.0.0, x-db table)
- [X] T004 Add data-model.md `newsletter_images.width` and `newsletter_images.height` to `packages/contracts/schemas/newsletter-image.schema.json` (1.1.0), data-model.md `newsletter_bodies.featured_checked_at` to `packages/contracts/schemas/newsletter-body.schema.json` (minor), and data-model.md `feed_items view.featured_images` to `packages/contracts/schemas/feed-entry.schema.json` (minor); `packages/contracts/VERSION` 4.5.0; `pnpm gate contracts --write`; `pnpm gate contracts --check` passes
- [X] T005 Write the database test first: `supabase/tests/database/21_newsletter_featured_images.test.sql` (columns and checks from data-model.md, RLS own rows only and no reader writes, cascade from items and newsletter_images, `feed_items.featured_images` null when the sender's always_load_remote_images is false and ordered array when true, `featured_image_backlog` execute for service_role only and its 30-day/limit/always-load filter)
- [X] T006 Write `supabase/migrations/20261211230000_newsletter_featured_images.sql`: columns, table with checks and RLS, partial index on unchecked bodies, `feed_items` view with `featured_images` appended last (keep spec 038's columns), `featured_image_backlog(uuid, timestamptz, int)` per data-model.md "Service-role function"; T005 passes; `pnpm gate migration-tests` passes

**Checkpoint**: contract 4.5.0 and the database are ready.

---

## Phase 3: User Story 1 - See a newsletter's main picture in the feed (P1) 🎯 MVP

**Goal**: a stored letter from an always-load sender gets its largest qualifying picture recorded, and the feed card shows it (lead picture when first, thumbnail otherwise).

**Independent test**: quickstart steps 3 and 5 with a single-picture letter (1200×800 photo, 600×90 masthead, 1×1 pixel).

### Tests first

- [X] T007 [P] [US1] `services/gmail/newsletters/tests/test_nl_imagesize.py`: PNG, GIF, baseline and progressive JPEG with a large EXIF APP1 before SOF, WebP VP8/VP8L/VP8X, truncated and junk bytes → None
- [X] T008 [P] [US1] `services/gmail/newsletters/tests/test_nl_featured.py`: candidates from HTML in reading order (remote http(s) and `cid:` matched to stored attachments by Content-ID, data: and pixel-sized dropped, declared-size prefilter, dedupe by URL); rule per research R5 (banner 600×90 skipped, 200×200 skipped, 1×1 skipped, largest area wins, measured at real size)
- [X] T009 [P] [US1] `services/gmail/newsletters/tests/test_nl_measure.py` with an `httpx.MockTransport`: user agent from worker settings, no Referer or cookies, at most 256 KiB read, 5 s per picture, 12 per letter, 4 at a time, 10 s letter budget, non-image and error responses → no size, redirects followed (max 3)
- [X] T010 [P] [US1] Store tests in `services/gmail/newsletters/tests/test_nl_store.py`: `Sender` carries `always_load_remote_images`; `store_image` sends width/height when known; `save_featured` writes rows (url or image_id) and sets `featured_checked_at` even when there are none
- [X] T011 [US1] Sync tests in `services/gmail/newsletters/tests/test_nl_sync.py`: letter from an always-load sender → choice saved; attachment sizes recorded for every approved sender
- [X] T011a [P] [US1] SC-001 fixture set in `services/gmail/newsletters/tests/fixtures/featured/` (at least 20 synthetic newsletter-style letters with labelled expected main picture, built from public layout patterns, no real mail) and a test in `test_nl_featured.py` asserting ≥ 85% match and zero pixel/icon/banner picks
- [X] T012 [P] [US1] UI tests in `packages/ui/src/components/FeedItem/FeedItem.test.tsx`: newsletter with `images` (1) renders the lead picture when `variant: 'lead'` and the thumbnail otherwise; `alt=""`, no-referrer, lazy; error drops the picture and the picture area
- [X] T013 [P] [US1] Model and data tests: `apps/client/src/feed/model.test.ts` (newsletter with featured_images → images and lead when first), `apps/client/src/data/feedApi.test.ts` (one createSignedUrls call per page for storage_path entries, remote urls untouched, failure leaves those pictures out)

### Implementation

- [X] T014 [P] [US1] `services/gmail/newsletters/src/news_reader_gmail_newsletters/imagesize.py` (T007 passes)
- [X] T015 [P] [US1] `services/gmail/newsletters/src/news_reader_gmail_newsletters/featured.py`: `candidates(html, attachments)` and `choose(measured)` with the constants in one place (T008 passes)
- [X] T016 [P] [US1] `services/gmail/newsletters/src/news_reader_gmail_newsletters/measure.py`: `RemoteMeasurer` with the limits of research R4 (T009 passes)
- [X] T017 [US1] `services/gmail/newsletters/src/news_reader_gmail_newsletters/store.py`: sender flag, data-model.md `newsletter_images.width`/`.height` on `store_image`, `save_featured(item_id, owner_id, chosen)` writing data-model.md `newsletter_featured_images.*` rows and data-model.md `newsletter_bodies.featured_checked_at` (T010 passes)
- [X] T018 [US1] `services/gmail/newsletters/src/news_reader_gmail_newsletters/sync.py` and `runner.py`: measure attachments while storing; for always-load senders build candidates, measure remote ones, choose and save; one measurer per run (T011 passes)
- [X] T019 [US1] `packages/ui/src/components/FeedItem/FeedItem.tsx` and `FeedItem.css`: `images` on `FeedItemModel`, lead and thumbnail for newsletters, picture drop on error or small load (T012 passes)
- [X] T020 [US1] `apps/client/src/feed/model.ts` and `apps/client/src/data/feedApi.ts`: map featured_images, signed URLs for stored pictures, lead when first (T013 passes)
- [X] T021 [US1] Demo data in `apps/client/src/data/demoData.ts` (and `demoApi.ts` if needed): first item a newsletter with one inline-SVG picture; later letters with 2 and 3 tied pictures; one read; one without pictures

**Checkpoint**: US1 works end to end against fakes and in the demo feed.

---

## Phase 4: User Story 3 - The reader's image choice is respected (P1)

**Goal**: no remote request for other senders; switching off hides at once; switching on fills the last 30 days within one run.

- [X] T022 [US3] Tests first in `services/gmail/newsletters/tests/test_nl_sync.py`: a sender not set to always load → no measurer call and no featured_checked_at; catch-up picks newest-first unchecked letters within 30 days, ≤ 20 per reader, marks each checked, skips when out of time
- [X] T023 [US3] Store test: `featured_backlog(owner_id, since, limit)` calls the RPC and returns (item_id, html); attachments for those items are read with their sizes, in `services/gmail/newsletters/tests/test_nl_store.py`
- [X] T024 [US3] Implement `featured_backlog` and attachment lookup in `store.py`, and the catch-up step at the end of `sync_reader` in `sync.py` (T022, T023 pass)
- [X] T025 [US3] Client test then code: the feed shows no picture when `featured_images` is null and makes no picture request (`apps/client/src/feed/model.test.ts`); Playwright regression in `apps/client/tests/ui/newsletter-featured.spec.ts` that switching the sender setting off in the demo backend removes the pictures on the next feed load (demo `featured_images` follows the sender flag in `apps/client/src/data/demoApi.ts`)

---

## Phase 5: User Story 2 - Collage when several pictures tie (P2)

- [X] T026 [P] [US2] Tests first: `test_nl_featured.py` (4 tied 800×600 → first 3 in reading order; 2 tied; same URL twice counts once) and `FeedItem.test.tsx` (2 → two columns, 3 → one large plus two small, in lead and thumbnail; one failing picture of 3 leaves 2; of 2 leaves 1 as a normal picture)
- [X] T027 [US2] Collage grid CSS and markup in `packages/ui/src/components/FeedItem/FeedItem.tsx` and `FeedItem.css` per contracts/ui.md (T026 passes)

---

## Phase 6: User Story 4 - Read, dark and e-ink styling (P2)

- [X] T028 [US4] Tests first: `FeedItem.test.tsx` read newsletter pictures get the grayscale class path; Playwright `apps/client/tests/ui/newsletter-featured.spec.ts` lead + collages in light, dark and e-ink at phone and desktop widths with axe, and a layout regression check (no overflow of the collage cells)
- [X] T029 [US4] Make the existing `data-read` and e-ink grayscale rules cover collage cells in `FeedItem.css` (T028 passes); `pnpm gate snug` passes

---

## Phase 7: Polish & cross-cutting

- [X] T030 Visual QA (visual-qa skill) in light, dark and e-ink against the approved mockups; fix findings with regression tests; `pnpm gate qa-report --write` and fill `specs/044-newsletter-featured-images/visual-qa/report.json`
- [X] T031 Update `specs/044-newsletter-featured-images/README.md` status and earlier READMEs if needed (038's feed card description)
- [X] T032 Run `/speckit-converge` and implement every convergence task, BEFORE pushing (Chris's rule, Dec 11)
- [X] T033 `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm check:tooling` locally; then push, `pnpm record:ui`, publish the recording artifact, comment it on PR 79, `pnpm record:link`
- [ ] T034 Watch CI (watch-ci skill) until CI summary passes on the head; merge main in (no rebase) and re-check contract version / migration order against spec 043 if it merged first; mark ready; merge under Chris's Dec 11 permission once CI summary passes and the merge is clean
- [ ] T035 After merge (by hand on dev, quickstart step 6): set a real sender to always load images and check the feed within one worker run

---

## Dependencies & Execution Order

- Phase 2 blocks everything. US1 (Phase 3) is the MVP; US3 (Phase 4) extends the same worker code and must follow US1. US2 and US4 depend only on T019 (FeedItem) and can run in either order after it.
- Within each phase: tests first, then code.

### Parallel opportunities

- T002 with T005 (different packages).
- T007, T008, T009, T010, T012, T013 (separate test files); then T014, T015, T016 in parallel.
- US2 and US4 UI work in parallel after US1.

## Implementation Strategy

1. Phase 2, then US1 (worker + feed card) and check it in the demo feed.
2. US3 (catch-up and the setting rule), then US2 (collages), then US4 (modes).
3. Polish: visual QA, converge, then one push and CI.

## Phase 8: Convergence

- [X] T036 Limit the new e-ink grayscale rule in `packages/ui/src/components/FeedItem/FeedItem.css` to newsletter cards (`[data-kind='newsletter']`) so news rows stay unchanged, with the FeedItem and Playwright tests updated, per FR-013 (unrequested)
