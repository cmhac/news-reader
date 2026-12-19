---

description: "Tasks for spec 108, save news articles"
---

# Tasks: Save news articles

**Input**: Design documents from `/specs/108-save-news-articles/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/database.md, quickstart.md

**Tests**: Required by the constitution (VI): tests are written first and fail before the code.

## Phase 1: Setup

- [x] T001 Run `pnpm install` and `pnpm gate feature-context`; confirm `.specify/feature.json` points at `specs/108-save-news-articles`

## Phase 2: Foundational - the database allows saving news

- [x] T002 Extend `supabase/tests/database/37_saved_newsletters.test.sql` first (failing): a reader can insert a saved mark for a news item, can delete it (and no newsletter is deleted), another reader cannot see it, Bluesky items and another reader's newsletter are still refused (`reader_saved_items.item_id`, data-model.md)
- [x] T003 Add `supabase/migrations/20261219160000_save_news_articles.sql`: drop and recreate policy `reader_saved_items_insert` per contracts/database.md; comment the table "news or the reader's own newsletters"
- [x] T004 Update the descriptions in `packages/contracts/schemas/reader-saved-item.schema.json` and `feed-entry.schema.json` (`saved_at`), raise both `x-version` (minor) and `packages/contracts/VERSION`, run `pnpm gate contracts --write`, then `pnpm gate contracts --check` and fix `packages/contracts/tests/schemas.test.ts` if it pins versions

## Phase 3: User Story 1 - Save a news article from the feed (P1)

**Goal**: news cards' ⋯ menu offers Save / Unsave. **Independent test**: open a news card's menu in the feed, Save, reopen: Unsave; reload: still saved.

- [x] T005 [P] [US1] Write failing tests in `apps/client/src/pages/ItemMenu.test.tsx` (news item with `onToggleSaved` shows Save / Unsave; no `onToggleSaved` shows none) and in the feed page tests (news save calls `setSaved`; failure shows the not-saved message)
- [x] T006 [P] [US1] Extend `apps/client/tests/ui/saved-newsletters.spec.ts` (light, dark, e-ink): save a news card from the feed menu; the menu then says Unsave; add a news item to the stub in `apps/client/tests/support-supabase.ts` if missing
- [x] T007 [US1] In `apps/client/src/pages/ItemMenu.tsx` show the Save row for any item that gets `onToggleSaved` (drop the newsletter-only condition and fix the doc comment); check `apps/client/src/data/demoApi.ts` and `feedApi.ts` allow `setSaved` on news and fix them if not

## Phase 4: User Story 2 - Saved page lists news too (P1)

**Goal**: Saved mixes news and newsletters; news open at the publisher; copy says items. **Independent test**: save one of each, open Saved, open the article, unsave it.

- [x] T008 [P] [US2] Write failing tests in `apps/client/src/pages/Saved.test.tsx`: a saved news entry lists with the newsletter, opens at the publisher via `openLink` (not the letter route) and marks read, its menu shows Unsave and Share by URL with no public-link lookup, count line "saved items" / "1 saved item", empty state names both ways to save
- [x] T009 [P] [US2] Extend `apps/client/tests/ui/saved-newsletters.spec.ts`: the Saved list shows the saved news card, tapping opens a new tab (web), unsave removes it; add a saved news sample to the demo saved list in `apps/client/src/data/demoApi.ts`
- [x] T010 [US2] In `apps/client/src/pages/Saved.tsx`: `open()` opens news like `Feed.tsx` (`openTarget`/`openLink`, "This link cannot be opened." notice), `setMenu()` looks up shares only for newsletters, menu `onShare` shares news by URL, `openLabel` passed, `savedMeta` and `SavedEmpty` copy per spec; update `saved.css` only if needed
- [x] T011 [US2] Update the spec 100 README status/assumption note in `specs/100-saved-newsletters/README.md` ("news now saveable, see 108")

## Phase 5: Polish

- [x] T012 Run visual QA (`visual-qa` skill) on the feed menu and Saved in light, dark, e-ink; `pnpm gate qa-report --write`; run `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm gate migration-tests`
- [x] T013 `pnpm record:ui`, publish the recording, comment the link on PR 203, `pnpm record:link`; run `/speckit-converge`; tick tasks, README status, project memory note; push once and watch CI

## Dependencies

T002 -> T003 -> T004 -> (US1, US2 can run in parallel) -> Polish. US2 depends on US1's menu change (T007) for the news Unsave row.

## Parallel examples

T005 and T006; T008 and T009.

## Strategy

MVP is Phase 2 plus US1; US2 completes the loop (finding and opening what was saved). Ship both in this one pull request.
