# Implementation Plan: The feed heading shows the selected topic

**Branch**: `120-topic-name-in-feed-heading` | **Date**: 2026-12-26 | **Spec**: [spec.md](spec.md)

## Summary

On the feed page, when a topic is selected the `h1` shows the topic's name (the name the bar already uses) instead of "Feed", and the small line under it drops the repeated name and starts with the item count. Client only.

## Technical Context

**Language/Version**: TypeScript, React (Ionic)

**Primary Dependencies**: none new

**Storage**: N/A. No schema, contract or database change

**Testing**: Vitest (unit, `FeedTopics.test.tsx`), Playwright with axe (`tests/ui/topics.spec.ts`), Snug (layout)

**Target Platform**: web, iOS, Android, desktop; light, dark and e-reader

**Project Type**: client app

**Constraints**: filtering and order unchanged (constitution VIII); long names must wrap or shorten without moving the Sources button; the list's accessible name stays "Feed"

## Constitution Check

Pass, before and after design. Spec and mockups approved by Chris (I); tests first (VI); visual review and recording (VII); interface text through the `ui-copy` skill with a copy review (VII); filtering never reorders (VIII); no contract change (V).

## Project Structure

```text
apps/client/src/pages/Feed.tsx           heading uses bar.name(topic) when a topic is picked; small line drops the name
apps/client/src/styles (feed header)     let a long heading wrap/shorten beside Sources, if Snug needs it
apps/client/src/pages/FeedTopics.test.tsx, apps/client/tests/ui/topics.spec.ts
specs/120-.../ui-copy, visual-qa
```

`data-model.md` and `contracts/` are not needed: no data or interface between systems changes.

**Structure Decision**: existing files only. Spec 121 (the topic bar's choice of topics, PR 230) edits the same screen and expects this change to merge first.
