# Implementation Plan: Newsletters and articles apart

**Branch**: `139-newsletter-full-cards` | **Date**: 2026-12-28 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/139-newsletter-full-cards/spec.md`

## Summary

The app asks for articles and newsletters separately: the feed's pages hold only articles, and one small request beside them brings the newest newsletters. The rows still live in one list in memory, so read marks, hiding, Undo and saving work as they do now, and are split only when drawn. Topic sections are worked out from articles alone. All newsletters is the same feed screen with a newsletters-only filter in its address. No table, function or worker changes.

## Technical Context

**Language/Version**: TypeScript 5, React 19

**Primary Dependencies**: React Router, supabase-js, `@news-reader/ui`

**Storage**: None new. Reads `feed_items`, which its reader can read today

**Testing**: Vitest and Testing Library, Playwright with axe, Snug

**Target Platform**: Web, iOS and Android (Capacitor), desktop (Electron)

**Project Type**: Client of the monorepo, `apps/client` and `packages/ui`

**Performance Goals**: First screen no later than today (SC-004)

**Constraints**: Phones, computers and paged E-reader; nothing moves while reading

**Scale/Scope**: One screen, three views of it: the main feed, a topic, all newsletters

## Constitution Check

| Principle | Result |
| --- | --- |
| I, II | Chris approved the spec and mockups on Dec 28. Chris merges |
| V Contract | No change to schemas, tables or functions |
| VI Tests | Tests first. Grouping and layout are pure functions with their own tests |
| VII Visual QA | Visual QA, one recording and a copy review are in the tasks |
| VIII Feed order | **Changed by this feature**, with the wording Chris approved in FR-016 (version 4.6.0) |

No violations. Checked again after design: the same.

## Project Structure

### Documentation (this feature)

```text
specs/139-newsletter-full-cards/
├── plan.md, research.md, data-model.md, quickstart.md
├── contracts/feed-views.md
├── design/
└── tasks.md
```

### Source Code (repository root)

```text
apps/client/src/
├── data/feedApi.ts, demoApi.ts   # The newsletters-only filter; other pages leave newsletters out
├── feed/useFeed.ts, feedMemory.ts # Loads both kinds, keeps both, says whether the feed is split
├── sections/
│   ├── layout.ts                 # Articles only
│   ├── groups.ts                 # The two parts, for the main feed and a topic
│   ├── feedBlocks.tsx            # Part headings, Earlier, the All newsletters row
│   ├── useFeedLayout.ts          # No longer asks for newsletters' topics
│   ├── letterTopics.ts           # Removed
│   └── sections.css
└── pages/Feed.tsx, feedPlace.ts
packages/ui/src/components/icons.tsx  # The newspaper icon
.specify/memory/constitution.md, CLAUDE.md, tooling/src/recording-scripts.ts
```

**Structure Decision**: Grouping stays in `apps/client/src/sections/`, where `137` put it.

## Complexity Tracking

None.
