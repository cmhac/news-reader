# Implementation Plan: Header Skeletons

**Branch**: `130-header-skeletons` | **Date**: 2026-12-27 | **Spec**: [spec.md](spec.md)

## Summary

One `TitleSkeleton` component drawn inside existing headings while their data is pending, plus a "finished without a name" fallback for each header.

## Technical Context

TypeScript, React 18 client in `apps/client`; Vitest and Playwright (with the stubbed Supabase in `tests/support-supabase.ts`). No data, contract or database change.

## Constitution Check

Spec-driven, tests first, 100% changed-line coverage, visual QA and recording, `ui-copy` for the new spoken word "Loading" and fallback words. No violations.

## Design

- `shell/TitleSkeleton.tsx`: a span holding a non-breaking space (so the line box is exactly the title's) with a bar drawn behind it and screen-reader text "Loading". A gentle opacity pulse only when motion is allowed and the mode is not e-reader.
- Feed, one source: pending while the feed status is `loading` and the source is not in the counts. Afterwards the existing "This source" fallback.
- Feed, topic: a name from the built-in short or facet lists shows at once; otherwise pending until the topic bar data is in. A code unknown after that reads "Topic". The empty-feed body waits for the name too.
- Saved collection: pending until the collection list answers with this collection; a failed answer reads "Collection".
- Newsletter reading view: pending while an item opened by address has not answered. The body keeps its skeleton until then, so no stand-in is baked into the frame. `LetterFrame.sender` widens from string to `ReactNode`.
- Admin pass detail (found while auditing): the "Pass" heading shows the skeleton while the run list is still loading.

## Project Structure

`apps/client/src/{shell,pages,pages/admin}`, `apps/client/tests/ui/header-skeletons.spec.ts`, `packages/ui/src/components/LetterFrame/`.
