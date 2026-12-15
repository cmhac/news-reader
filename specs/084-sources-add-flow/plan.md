# Implementation Plan: Sources shows followed outlets, with an Add new sources flow

**Branch**: `084-sources-add-flow` | **Date**: 2026-12-15 | **Spec**: [spec.md](spec.md)
**Input**: Feature specification from `specs/084-sources-add-flow/spec.md` (option C, approved by Chris Dec 14 2026)

## Summary

Sources keeps its Newsletters section and lists only the outlets the reader follows (alphabetical, with logo), with an "Add new sources" button under them. A phone reader swipes a followed row left to reveal "Stop following"; on a computer each row has a ⋯ button that opens a small menu with "Stop following". Stopping shows an Undo bar. "Add new sources" opens a new Discover screen (`/sources/discover`): search, then one card per active outlet the reader does not follow, with its two newest headlines and a Follow/Following button; "See recent stories" opens a preview (`/sources/discover/<id>`) of that outlet's recent stories with a Follow button. "Request an outlet" moves from Sources to the end of Discover and its no-match result. Everything is client side: the stories already visible to every reader (the `feed_items` view shows unfollowed outlets' items to a filtered view) and the existing `reader_sources` choice. No migration, no contract change. It replaces spec 079's on/off ordering.

## Technical Context

**Language/Version**: TypeScript 5 / React 19 (Ionic React client, `apps/client`)
**Primary Dependencies**: `@news-reader/ui` (SourceLogo, FeedItem, Button, ErrorState, icons), react-router, Supabase JS (through the existing `FeedApi` and `CatalogueApi`)
**Storage**: Supabase Postgres, unchanged: `reader_sources` (follow), `items` via `feed_items` (headlines), `sources` (catalogue)
**Testing**: Vitest + Testing Library (unit, 100% changed-line coverage), Playwright UI suites with axe, Snug layout check
**Target Platform**: web, Capacitor iOS/Android, Electron desktop (same bundle)
**Project Type**: client app screen change
**Performance Goals**: Discover shows cards within 1 s on dev with up to ~50 outlets (one small query per outlet, run together; SC-004)
**Constraints**: no new data stored or fetched from outside; e-ink, dark and light; 320 px wide phones; touch targets ≥ 44 px
**Scale/Scope**: catalogue of 5 (dev) to ~50 outlets; one screen changed (Sources), two new (Discover, preview)

## Constitution Check

| Principle | Status |
| --- | --- |
| I. Spec-driven | Spec approved by Chris (option C) on Dec 14; clarify found no open questions. |
| II. Chris merges | PR 157 stays with Chris to merge. |
| V. Contract | No schema, migration or generated-type change. Only client interfaces (`FeedApi` option, `CatalogueApi.chosen`) change; both backends (Supabase, demo) implement them. |
| VI. Tests first | Unit tests for the new screens and API methods are written before the code; 100% changed lines; Playwright regression tests for the new layouts. Spec 079's ordering tests are replaced, not weakened, because the behaviour they test is removed by an approved spec. |
| VII. Visual QA + recordings | visual-qa skill on Sources, Discover and preview in light, dark, e-ink at phone and desktop widths; mockups in `design/` approved; recording published and linked. |
| VIII. Content rules | Headlines and previews show only metadata and links already stored; stories still open at the publisher. Newest first, no ranking. |
| X. Gates | Hooks on every commit; converge before the single push. |

Result: PASS (re-checked after design: PASS).

## Project Structure

### Documentation (this feature)

```text
specs/084-sources-add-flow/
├── plan.md, research.md, data-model.md, quickstart.md
├── contracts/ui.md        # routes, screen states, client interface changes
├── design/                # approved mockups (option C)
└── tasks.md               # /speckit-tasks
```

### Source Code

```text
apps/client/src/
├── data/
│   ├── feedApi.ts             # ViewOptions.limit (page size override)
│   ├── demoApi.ts             # honours limit
│   ├── catalogueApi.ts        # chosen(): ids the reader follows
│   └── demoCatalogue.ts       # chosen() from the shared hidden set
├── pages/
│   ├── Sources.tsx            # followed list only, Add new sources, routes discover/preview
│   └── sources/
│       ├── FollowedRow.tsx    # row: open; swipe-to-reveal (touch) or ⋯ menu (pointer)
│       ├── Discover.tsx       # search + outlet cards + Request an outlet
│       ├── OutletCard.tsx     # logo, name, site, two headlines, Follow/Following
│       ├── OutletPreview.tsx  # recent stories + Follow bar
│       ├── discoverSearch.ts  # name/website match, case and accent blind
│       └── sources.css        # new classes (tokens only)
└── (OutletRow.tsx, OutletCheck.tsx stay for onboarding's StepOutlets only)
apps/client/tests/ui/
├── sources-followed.spec.ts   # replaces sources-order.spec.ts
└── sources-discover.spec.ts
tooling/src/recording-scripts.ts # new scripted clips
```

**Structure Decision**: all changes are inside `apps/client` (plus a recording script in `tooling`). New pieces sit beside the existing Sources parts in `pages/sources/`.

## Complexity Tracking

None.
