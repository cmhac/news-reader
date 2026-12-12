# Implementation Plan: Show unread counts for newsletters only

**Branch**: `059-hide-news-unread-counts` | **Date**: 2026-12-12 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/059-hide-news-unread-counts/spec.md`

## Summary

Unread counts that include news stories (outlets, Bluesky) disappear from every screen; newsletter counts stay. This is a client-only change in `apps/client`: one small pure module decides which count a view may show, and the five places from the audit (feed header, Sources panel, Sources page, Mark all read, landing example caption) read from it. The data behind counts (`feed_unread_counts`) is unchanged, so the hidden story counts can still decide whether Mark all read is available.

## Technical Context

**Language/Version**: TypeScript 5 (React 19, Ionic), as the rest of `apps/client`

**Primary Dependencies**: existing `@news-reader/ui` components; no new packages

**Storage**: N/A (no schema, migration or contract change)

**Testing**: Vitest + Testing Library (unit and component), Playwright UI suites with axe, Snug layout gate

**Target Platform**: web, Android/iOS shells (Capacitor), desktop (Electron): same client bundle

**Project Type**: client app inside the pnpm monorepo

**Performance Goals**: no change; counts are summed from the list already loaded

**Constraints**: 100% coverage of changed lines; visual QA in light, dark, e-ink; no layout regressions (Snug)

**Scale/Scope**: 6 client files plus tests; the Sources panel (`SourceFilter.tsx`) is also being changed by spec 058 (PR 110)

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- I Spec-driven: spec 059, clarified and approved (coordinator, Dec 12). Pass.
- II Chris merges: the thread stops at ready to merge (Chris merges himself today). Pass.
- V Contract: unchanged; no schema, migration or generated type touched. Pass.
- VI Tests first: each place in the audit gets a failing test before the change (FR-010). Pass.
- VII Visual QA and recordings: changed screens reviewed in all modes; recording published and linked. Pass.
- VIII Product rules: no ranking or ordering change; read state handling unchanged. Pass.

Post-design re-check: still passes; no violations to track.

## Project Structure

### Documentation (this feature)

```text
specs/059-hide-news-unread-counts/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/ui-counts.md
├── design/              # approved mockups
└── tasks.md
```

### Source Code (repository root)

```text
apps/client/src/
├── feed/
│   ├── counts.ts            # NEW: which unread count a view may show (newsletters only)
│   ├── counts.test.ts       # NEW
│   └── useFeed.ts           # adds `shownUnread` (newsletters only, null for an outlet view)
├── pages/
│   ├── Feed.tsx             # header text, Mark all read count and undo bar
│   ├── MarkAllRead.tsx      # question, button and undo bar without a number
│   ├── SourceFilter.tsx     # outlets lose counts; All sources counts newsletters
│   ├── Sources.tsx          # passes no count to outlet rows
│   ├── sources/OutletRow.tsx  # no unread count
│   └── ExampleFeed.tsx      # caption without a count
└── tests/ui/unread-counts.spec.ts   # NEW Playwright check across screens
```

**Structure Decision**: all changes live in `apps/client`; `packages/ui` is untouched (its `FeedItem` keeps the per-item "Unread" label, FR-009).

## Complexity Tracking

None.
