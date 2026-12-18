# Implementation Plan: Saved newsletters always look unread

**Branch**: `105-saved-always-unread-look` | **Date**: 2026-12-18 | **Spec**: [spec.md](spec.md)

## Summary

On the Saved page, draw every card with the unread style. The Saved page builds each card from a feed-card model whose `read` flag drives the greyed look; the page passes `read: false` to the card only for drawing. The stored read state, the ⋯ menu (which reads the real model), the feed and unread counts are not touched.

## Technical Context

**Language/Version**: TypeScript, React (apps/client)
**Primary Dependencies**: `@news-reader/ui` FeedItem (unchanged)
**Storage**: N/A (no data or contract change)
**Testing**: Vitest component test for the Saved page; Playwright `tests/ui/saved-newsletters.spec.ts` in light, dark and e-ink
**Target Platform**: web, iOS, Android, desktop (same app)
**Project Type**: web app (monorepo)
**Constraints**: presentation only; 100% coverage on changed lines

## Constitution Check

- I Spec-driven: yes. II Chris merges: yes. V Contract: no change. VI Tests first, regression test added: yes. VII Visual QA and recording: yes; minor UI, no mockups needed. VIII Content rules: unaffected. No violations.

## Project Structure

```text
specs/105-saved-always-unread-look/   spec.md, plan.md, research.md, data-model.md, quickstart.md, tasks.md
apps/client/src/pages/Saved.tsx       row(): pass read:false to the card
apps/client/tests/ui/saved-newsletters.spec.ts   regression test
```

**Structure Decision**: a one-line change in the Saved page's card builder; no change to the shared FeedItem, so the feed is unaffected by construction.
