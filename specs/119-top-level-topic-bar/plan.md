# Implementation Plan: The topic bar shows only top-level topics

**Branch**: `119-top-level-topic-bar` | **Date**: 2026-12-23 | **Spec**: [spec.md](spec.md)

## Summary

Remove narrowing from the topic bar. The bar always lists the top-level topics; the tab marked is the top-level topic that holds the picked one. Client only.

## Technical Context

**Language/Version**: TypeScript, React (Ionic)

**Primary Dependencies**: none new

**Storage**: N/A. No schema, contract or database change

**Testing**: Vitest (unit), Playwright with axe (screens), Snug (layout)

**Target Platform**: web, iOS, Android, desktop; light, dark and e-reader

**Project Type**: client app

**Constraints**: the feed's order and filtering are unchanged (constitution VIII)

## Constitution Check

Pass, before and after design. Spec approved by Chris (I); tests first (VI); visual review and recording (VII); filtering never reorders (VIII); no contract change (V).

## Project Structure

```text
apps/client/src/topics/useTopicBar.ts    always load the top level; work out which tab is marked
apps/client/src/topics/TopicBar.tsx      drop the back arrow and the "All <topic>" tab
apps/client/src/data/topicsApi.ts        counts() takes no parent
apps/client/src/topics/TopicBar.test.tsx, src/pages/FeedTopics.test.tsx,
apps/client/src/data/topicsApi.test.ts, tests/ui/topics.spec.ts
```

`data-model.md` and `contracts/` are not needed: no data or interface between systems changes.

**Structure Decision**: existing files only.
