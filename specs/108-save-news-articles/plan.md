# Implementation Plan: Save news articles

**Branch**: `108-save-news-articles` | **Date**: 2026-12-19 | **Spec**: [spec.md](spec.md)

## Summary

Spec 100 built saving for newsletters. The saved mark table (`reader_saved_items`), the `saved_items` view and the Saved page already work for any item row; three newsletter-only limits remain: the table's insert policy, the ⋯ menu's Save row, and the Saved page's open, share and copy. This feature lifts those for news. A new migration widens the insert policy to news items (shared catalogue rows); the menu shows Save on news cards in the feed and on Saved; the Saved page opens a news card at the publisher the way the feed does, shares news by its link, and says "saved items".

## Technical Context

**Language/Version**: TypeScript, React (apps/client); SQL (Supabase Postgres)
**Primary Dependencies**: existing `ItemMenu`, `openLink` / `openTarget` (spec 033), `useSaved`, `useFeed.setSaved`
**Storage**: `reader_saved_items` (no new column); one migration replacing the insert policy
**Testing**: pgTAP database test (news save allowed, Bluesky and another reader's newsletter refused, mark private); Vitest for ItemMenu, Saved and copy; Playwright `tests/ui/saved-newsletters.spec.ts` extended (save news from the feed menu, appears on Saved, opens at publisher, unsave) in light, dark, e-ink
**Target Platform**: web, iOS, Android, desktop (same app)
**Project Type**: web app (monorepo)
**Constraints**: 100% coverage on changed lines; contract version bump for the two schemas whose descriptions say "newsletter only"

## Constitution Check

- I Spec-driven: yes. II Chris merges: yes. V Contract: descriptions of `reader-saved-item` and `feed-entry.saved_at` change, versions bumped, generated types regenerated; no shape change. VI Tests first, regression tests: yes. VII Visual QA, recording; minor UI, no mockups. VIII Content: unchanged; a saved news mark is a pointer to a catalogue row, no article text stored. No violations.

## Project Structure

```text
specs/108-save-news-articles/             spec.md, plan.md, research.md, data-model.md, quickstart.md, tasks.md
supabase/migrations/<ts>_save_news_articles.sql   replace insert policy
supabase/tests/database/                  extend the saved-newsletters test file
packages/contracts/schemas/               reader-saved-item, feed-entry: description + x-version; VERSION
apps/client/src/pages/ItemMenu.tsx        Save row for any item with onToggleSaved
apps/client/src/pages/Feed.tsx            (already passes onToggleSaved to every menu)
apps/client/src/pages/Saved.tsx           open news at the publisher, share news by link, copy
apps/client/src/data/demo*                demo saved sample includes a news item
apps/client/tests/ui/saved-newsletters.spec.ts
```

**Structure Decision**: no new files in the app; relax the three limits in place. The after-delete trigger already only deletes newsletters, so unsaving news deletes nothing.
