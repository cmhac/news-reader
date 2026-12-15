---
description: "Task list for spec 081: show images by default on approved newsletters"
---

# Tasks: Show images by default on approved newsletters

**Input**: Design documents from `/specs/081-show-images-by-default/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/database.md, contracts/ui.md, quickstart.md

**Tests**: Required (constitution VI): tests first, then code. 100% coverage on changed lines.

## Format: `[ID] [P?] [Story] Description`

## Phase 1: Setup

- [x] T001 Confirm `.specify/feature.json` points at `specs/081-show-images-by-default` and `pnpm install` is done

## Phase 2: Foundational (contract, database, worker)

- [x] T002 [P] Update contract tests first: fixtures `packages/contracts/fixtures/valid/newsletter-sender--full.json` and `newsletter-sender--name-key.json` lose the field, delete `fixtures/invalid/newsletter-sender--images-not-boolean.json`, add an invalid fixture that sets the removed field (additionalProperties) in packages/contracts/fixtures/
- [x] T003 Drop `always_load_remote_images` from `packages/contracts/schemas/newsletter-sender.schema.json` (data-model.md `newsletter_senders`), raise its `x-version` and `packages/contracts/VERSION` to 6.0.0, run `pnpm gate contracts --write`, then `pnpm gate contracts --check`
- [x] T004 [P] Write failing database tests in supabase/tests/database/ (new `22_images_by_default.test.sql`): column is gone; an approved sender never switched on carries `featured_images` in `feed_items`; `featured_image_backlog` returns unchecked letters of every approved sender in the window and none of waiting or rejected senders; update `11_sender_images_gmail_reconnect.test.sql` and `21_newsletter_featured_images.test.sql` to drop the setting (contracts/database.md)
- [x] T005 Write migration supabase/migrations/20261215120000_images_by_default.sql: recreate `feed_items` (same columns as spec 062), recreate `featured_image_backlog`, then drop the column (contracts/database.md); run `pnpm gate migration-tests`
- [x] T006 [P] Update worker tests first in services/gmail/newsletters/tests/ (`test_nl_store.py`, `test_nl_sync.py`, `test_nl_runner.py`, `gmail_fakes.py`): a letter from any approved sender is measured and featured; no flag on the sender record
- [x] T007 Remove `always_load_remote_images` from `Sender` and its row parsing in services/gmail/newsletters/src/news_reader_gmail_newsletters/store.py, the `always_load` argument of approve, and the flag check in `sync.py` (measure whenever a measurer exists); backlog stays approved-only

## Phase 3: User Story 1 - See pictures when opening a newsletter (P1) MVP

**Goal**: Letters from approved senders always load pictures, with no images controls.

**Independent Test**: Demo feed, open a letter from a sender that was off: pictures show, no banner, no images button, no "Remote image hidden" box, at 390 and 1280 px.

- [x] T008 [P] [US1] Write failing tests in apps/client/src/pages/Letter.test.tsx: no banner, button, menu or notice; pictures load without a tap; a failed picture shows its alt text; a hidden-picture tap no longer focuses a banner
- [x] T009 [P] [US1] Write failing Playwright tests in apps/client/tests/ui/letter.spec.ts: no images controls at 320/390/1280 in light, dark and e-ink, no gap under the bar, phone bar no taller than before, axe clean
- [x] T010 [US1] Update `LetterFrame` tests in packages/ui/src/components/LetterFrame/LetterFrame.test.tsx, then remove the images banner/button wiring from `LetterFrame.tsx`; delete `ImagesButton.tsx` and its test; keep `ImagesBanner.tsx` for the share page (research R3); fix packages/ui/src/index.ts exports and snapshots in packages/ui/src/snapshots/
- [x] T011 [US1] In apps/client/src/pages/Letter.tsx always call `prepareNewsletter` with images on, drop the images state, `always`, `IMAGES_NOT_SAVED`, banner focus on picture tap and the sender-row setting effect; keep the preload check that swaps broken pictures for alt text (research R6)
- [x] T012 [US1] Update `newsletterHtml.ts` tests then make the image CSP and prepare options unconditional where Letter used the mode; keep tracking pixels and remote CSS pictures dropped, and keep the hide mode for `SharedLetter.tsx` (apps/client/src/feed/newsletterHtml.ts)

## Phase 4: User Story 2 - Senders page has no image switch (P1)

**Goal**: Approved rows show name, address, count and Reject only.

**Independent Test**: Approved tab at 390 px: no switch and no settings caret; waiting rows keep their caret.

- [x] T013 [P] [US2] Write failing tests in apps/client/src/pages/Senders.test.tsx, apps/client/src/senders/SenderSettings.test.tsx (delete) and apps/client/tests/ui/sender-settings.spec.ts (delete) / senders.spec.ts: no switch, no settings caret on approved rows; waiting caret unchanged; rows no taller than the old closed state
- [x] T014 [US2] Remove `SenderSettings.tsx`, `useSenderSettings`, the `setAlwaysLoad` plumbing in apps/client/src/pages/Senders.tsx, apps/client/src/senders/useSenders.ts and apps/client/src/data/sendersApi.ts, and the field from demo data in apps/client/src/data/demoApi.ts and demoData.ts; fix the `ApprovedRow` layout and styles so rows keep the grid without a caret
- [x] T015 [US2] Update apps/client/tests/e2e/senders.spec.ts, apps/client/tests/support-supabase.ts and apps/client/tests/ui/newsletter-featured.spec.ts for the removed field and featured pictures for every approved sender

## Phase 5: User Story 3 and 4 - Existing senders and feed pictures (P1, P2)

**Goal**: Senders that had images off show pictures; feed cards use featured pictures for every approved sender.

**Independent Test**: Demo sender that was off shows featured pictures on its feed cards and pictures in its letters.

- [x] T016 [P] [US3] Write failing tests in apps/client/src/data/demoApi.test.ts and apps/client/src/pages/Feed.test.tsx: featured pictures appear for every approved sender's newsletters
- [x] T017 [US3] Make the demo API return featured pictures for all approved senders (apps/client/src/data/demoApi.ts); verify with the database tests T004 that real data does the same

## Phase 6: User Story 5 - Privacy page (P1)

**Goal**: The Privacy page's Images section matches the new behavior.

**Independent Test**: Read the Privacy page: contracts/ui.md text, no "stay hidden until you allow them" sentence.

- [x] T018 [P] [US5] Write failing test in apps/client/src/pages/public.test.tsx for the new Images section text and the absence of the old sentence
- [x] T019 [US5] Reword the Images section in apps/client/src/pages/Privacy.tsx (approved senders' pictures load; trackers and remote style pictures blocked; sender sees the request; shared links hide pictures until the visitor loads them)
- [x] T020 [US5] Check apps/client/src/pages/SharedLetter.tsx and its tests still pass unchanged (FR-009)

## Phase 7: Polish and cross-cutting

- [x] T021 Update README status lines of specs 025, 039, 044, 047 and 055 to say what this spec superseded (FR-012), plus this spec's README and status to Implemented
- [ ] T022 Run `visual-qa` in light, dark and e-ink at 320/390/1280 for the letter view, Approved senders, Privacy and Feed; write `pnpm gate qa-report --write` and its findings in specs/081-show-images-by-default/visual-qa/report.json
- [ ] T023 `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm check:tooling`, worker `uv run pytest`, and `pnpm gate snug`; fix every failure
- [ ] T024 Run `pnpm record:ui`, publish `.recordings/` as an artifact, comment the link on the pull request, run `pnpm record:link`
- [ ] T025 Converge, tick tasks, final bookkeeping, then push once and watch CI

## Dependencies

Phase 2 (contract, migration, worker) first. US1 and US2 can then run in parallel (different files); US3/US4 depend on T005 and T011; US5 is independent after Phase 2. Polish last.

## Phase 8: Convergence

- [x] T026 Correct research.md R3 (SharedLetter has its own banner markup; only the CSS stays) per FR-009 (partial)
