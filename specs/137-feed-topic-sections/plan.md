# Implementation Plan: Topic sections in the feed

**Branch**: `137-feed-topic-sections` | **Date**: 2026-12-27 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/137-feed-topic-sections/spec.md`

## Summary

The app groups the main feed itself, from rows the server already sends. When the feed is opened or refreshed it loads the last 24 hours, works out which item goes in which section, and keeps that **layout** until the next opening. Everything drawn comes from the layout plus the live rows, so read marks, hides and arrivals show at once without moving a section. No table, function or worker changes.

## Technical Context

**Language/Version**: TypeScript 5, React 19

**Primary Dependencies**: Ionic React, React Router, supabase-js, `@news-reader/ui`

**Storage**: None new. Reads `feed_items` and `item_section_topics` (both readable by their reader today)

**Testing**: Vitest and Testing Library, Playwright with axe, Snug

**Target Platform**: Web, iOS and Android (Capacitor), desktop (Electron)

**Project Type**: Client of the monorepo, `apps/client` and `packages/ui`

**Performance Goals**: First screen at most half a second later than today (SC-005)

**Constraints**: Phones, computers and paged E-reader; nothing moves while reading

**Scale/Scope**: One screen. About 100 to 150 rows for 24 hours, at most 10 topic sections

## Constitution Check

| Principle | Result |
| --- | --- |
| I, II | Spec and mockups approved by Chris on Dec 27. Chris merges |
| V Contract | No change to schemas, tables or functions |
| VI Tests | Tests first. The layout rules are pure functions with their own tests |
| VII Visual QA | Visual QA, one recording and a copy review are in the tasks |
| VIII Feed order | **Changed by this feature**, with the wording Chris approved in FR-022 (version 4.5.0). Order inside a section stays the feed's order |

No violations. Checked again after design: the same.

## Project Structure

### Documentation (this feature)

```text
specs/137-feed-topic-sections/
├── plan.md, research.md, data-model.md, quickstart.md
├── contracts/feed-layout.md
├── design/
└── tasks.md
```

### Source Code (repository root)

```text
apps/client/src/
├── sections/
│   ├── layout.ts            # Which item goes where, and in what order (pure)
│   ├── groups.ts            # Layout + live rows = what to draw (pure)
│   ├── useFeedLayout.ts     # When the layout is worked out, look-back, newsletter topics
│   ├── useSectionSpy.ts     # Which section is being read, and jumping to one
│   ├── NewsletterLine.tsx   # One line of the unread list
│   └── sections.css
├── feed/useFeed.ts          # Loads a whole day, keeps the main feed when another screen opens
├── feed/feedMemory.ts       # That kept feed
├── ereader/useFeedPager.ts  # Turn to the page holding a row
├── topics/TopicBar.tsx      # Tabs are sections
├── topics/useTopicBar.ts, topicBarStore.ts
├── data/topicsApi.ts, demoApi.ts
└── pages/Feed.tsx
```

**Structure Decision**: Everything new is in `apps/client/src/sections/`. `Feed.tsx` keeps the screen and hands grouping to it.

## Complexity Tracking

None.
