# Implementation Plan: Request a missing outlet from Sources

**Branch**: `134-request-missing-outlet` | **Date**: 2026-12-27 | **Spec**: [spec.md](spec.md)

## Summary

Change the end of the Sources list: which boxes show depends on the filter, and a new box links to the existing request form. One component file changes.

## Technical Context

**Language/Version**: TypeScript, React (the existing Ionic client)

**Primary Dependencies**: none new

**Storage**: none new; requests are saved by the existing form

**Testing**: Vitest, Playwright with axe, Snug

**Target Platform**: web, iOS, Android, desktop (shared client)

**Project Type**: client only

## Constitution Check

Spec first (I), Chris merges (II), no contract change (V), tests before code (VI), visual QA, recording and copy review (VII): all apply and pass. No content, secrets or deploy changes.

## Project Structure

- `apps/client/src/pages/sources/SourceList.tsx`: the boxes and the search result
- `apps/client/src/pages/sources/NewsletterSources.test.tsx`, `SourcesFollowed.test.tsx`: unit tests
- `apps/client/tests/ui/request-outlet-box.spec.ts`: browser test

- `apps/client/src/native/keyboardSpace.ts`: scroll the focused box into view with the keyboard open (FR-008)

No styles change: the box reuses the newsletter box's classes. The form already takes `?name=`.

## Complexity Tracking

None.
