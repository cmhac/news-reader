# Implementation Plan: Saved collections

**Branch**: `110-saved-collections` | **Date**: 2026-12-19 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/110-saved-collections/spec.md` (approved by Chris with the mockups in [design/](design/), Dec 19).

## Summary

Saved becomes a list of collections. **All** is the existing saved list (spec 100, 108) and is not stored as a collection. Named collections are two new owner-only tables: `reader_collections` (name, times) and `reader_collection_items` (which saved items are in which collection). An entry's foreign key points at the reader's saved mark, so unsaving or deleting an item takes it out of every collection in the database itself. Two views feed the app: `collection_summaries` (name, count, newest entry for the cover) and `collection_entries` (saved items with the collection and the time added). One function, `add_to_collection`, saves an item if needed and files it in one step.

In the app, `/saved` becomes the list of collections, `/saved/all` the existing list, `/saved/c/:id` a named collection; letters open under each (`…/letter/:id`, old `/saved/letter/:id` links redirect). Card ⋯ menus get Add to collection… (a picker sheet with ticks and New collection) and, inside a named collection, Remove from <name>. A short "Saved" bar with Add to collection follows every save. A collection's ⋯ menu offers Add saved items (pick several from All), Rename and Delete (confirmed).

## Technical Context

**Language/Version**: TypeScript 5, React 19 (apps/client); SQL (Supabase Postgres 17)
**Primary Dependencies**: existing `useSaved`, `ItemMenu`, `Letter`, `FeedItem`, `SourceLogo`, `UndoBar` styles (`nr-undo`), `nr-panel` sheets, E-reader pager (spec 087)
**Storage**: 2 new tables, 2 new views, 1 function, 1 trigger; `reader_saved_items` unchanged
**Testing**: pgTAP (`supabase/tests/database/39_saved_collections.test.sql`); Vitest (data layer, demo, components); Playwright `apps/client/tests/ui/saved-collections.spec.ts` (light, dark, e-ink, phone and desktop) with stub support in `tests/support-supabase.ts`
**Target Platform**: web, iOS, Android, desktop (one app)
**Project Type**: web app in the monorepo
**Performance Goals**: ticks and renames show at once (optimistic), stored within one request
**Constraints**: 100% coverage on changed lines, 90% package floor; Snug and axe clean; no new dependencies
**Scale/Scope**: tens of collections per reader, hundreds of saved items

## Constitution Check

- **I Spec-driven**: spec and mockups approved by Chris (Dec 19, relayed message "This looks great, work through implementation"). Pass.
- **II Chris merges**: no merge permission; the thread marks the PR ready only. Pass.
- **V Contract**: new schemas `reader-collection` 1.0.0 and `reader-collection-item` 1.0.0, `feed-entry` gains optional `added_at` (minor), `VERSION` 6.8.0 → 6.9.0, fixtures, migration with database tests. Pass.
- **VI Tests first**: tasks put tests before code; regression tests for every bug found. Pass.
- **VII Visual QA and recordings**: approved mockups; visual-qa skill during work; recording before ready. Pass.
- **VIII Content**: an entry points at a saved mark; no text stored; no change to what is kept or deleted. Pass.
- **IX Secrets, X CI**: nothing new. Pass.

Re-checked after design: no violations; no complexity entries.

## Project Structure

### Documentation (this feature)

```text
specs/110-saved-collections/
├── spec.md, README.md, design/
├── plan.md, research.md, data-model.md, quickstart.md
├── contracts/database.md, contracts/ui.md
└── tasks.md
```

### Source Code (repository root)

```text
supabase/migrations/20261219190000_saved_collections.sql
supabase/tests/database/39_saved_collections.test.sql
packages/contracts/schemas/{reader-collection,reader-collection-item,feed-entry}.schema.json (+ generated, fixtures, VERSION)
apps/client/src/data/feedApi.ts            collections API (Supabase)
apps/client/src/data/demoApi.ts            collections in the demo app
apps/client/src/feed/useSaved.ts           list source generalised (All or one collection)
apps/client/src/feed/useCollections.ts     the list of collections (new)
apps/client/src/pages/Saved.tsx            routes: home, All, a collection
apps/client/src/pages/SavedHome.tsx        the list of collections (new)
apps/client/src/pages/CollectionPicker.tsx Add to collection sheet (new)
apps/client/src/pages/CollectionName.tsx   New / Rename sheet (new)
apps/client/src/pages/CollectionMenu.tsx   collection ⋯ sheet + delete confirm (new)
apps/client/src/pages/SavedBar.tsx         "Saved · Add to collection" bar (new)
apps/client/src/pages/ItemMenu.tsx         Add to collection…, Remove from <name>
apps/client/src/pages/Feed.tsx, Letter.tsx save bar and picker after saving
apps/client/src/pages/collections.css
apps/client/tests/support-supabase.ts      stub tables/views/function
apps/client/tests/ui/saved-collections.spec.ts
tooling/src/routes.ts                      new Saved routes for Snug and recordings
```

**Structure Decision**: keep Saved in `apps/client/src/pages` beside spec 100's files; new small components per sheet so each has its own unit test. No `packages/ui` change: covers use the existing `SourceLogo` and image fill tokens.

## Complexity Tracking

None.
