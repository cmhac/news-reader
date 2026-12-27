# Implementation Plan: Sources as one searchable list, a small Follow button and back buttons

**Branch**: `122-sources-list-follow-back` | **Date**: 2026-12-27 | **Spec**: [spec.md](spec.md)

## Summary

A client-only change. The Sources screen builds one sorted list from what it already loads (followed outlets, approved senders, unread counts) and filters it in memory. The feed's source panel is removed; its "Show hidden items" choice moves to a small in-memory store that the feed reads and Settings writes. One back button and one small Follow button are shared by the pages that need them.

## Technical Context

**Language/Version**: TypeScript, React, Ionic

**Primary Dependencies**: none new

**Storage**: none new; no database, contract or worker change

**Testing**: Vitest, Playwright with axe, Snug

**Target Platform**: web, iOS, Android, desktop; light, dark and e-reader

**Project Type**: client app (`apps/client`)

**Performance Goals**: typing in the search box filters at once for a few hundred sources

**Constraints**: interface text goes through `ui-copy`; 100% coverage of changed lines; feed order unchanged

**Scale/Scope**: tens of sources per reader

## Constitution Check

- I spec-driven: this folder. Chris approved the mockups before UI code. Pass.
- VI tests first: pure list functions and components are tested before they are written. Pass.
- VII visual QA, recording and copy review: in the tasks. Pass.
- VIII feed order: untouched. Stored mail rules: untouched; the review screen and its wording stay. Pass.

Re-checked after design: no change.

## Project Structure

```text
apps/client/src/
  nav/BackButton.tsx            the shared back arrow
  nav/origin.ts                 origins may also be /feed
  follow/SmallFollow.tsx, .css  the heading Follow button
  feed/showHidden.ts            "Show hidden items", in memory
  pages/settings/SettingsFeed.tsx
  pages/sources/sourceList.ts   build, sort, letter and filter rows
  pages/sources/SourceList.tsx  the list, search and filters
  pages/Sources.tsx             loads and puts them together
  pages/Feed.tsx                no Sources button; back and Follow in the heading
  (removed) pages/SourceFilter.tsx, sourceFilter.css, pages/sources/NewsletterReview.tsx
```

## Complexity Tracking

None.
