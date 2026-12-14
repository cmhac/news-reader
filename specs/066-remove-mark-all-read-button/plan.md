# Implementation Plan: Remove the Mark all read button

**Branch**: `066-remove-mark-all-read-button` | **Date**: 2026-12-14 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/066-remove-mark-all-read-button/spec.md`

## Summary

Delete the Mark all read button from the feed header and everything only it used: the confirmation dialog, the "marked read" undo bar entry, the `markAllRead` and `undoMarkAll` feed actions, the `markAllRead` method on the data API (Supabase and demo), the `canMarkAll` helper, and their tests and recording steps. The shared undo bar stays because "Hidden" undo uses it. The `mark_all_read` database function and its tests stay untouched; no migration.

## Technical Context

**Language/Version**: TypeScript, React 18 (Ionic), Vite

**Primary Dependencies**: existing client only; nothing added

**Storage**: N/A (no data change; `mark_all_read` SQL function kept)

**Testing**: Vitest unit and component tests, Playwright UI suites (layout, a11y), Snug

**Target Platform**: web, iOS, Android, desktop shells (one shared client)

**Project Type**: web app (apps/client)

**Performance Goals**: N/A

**Constraints**: 100% coverage on changed lines; no layout regressions in light, dark, e-ink

**Scale/Scope**: one screen header, ~10 files of removals

## Constitution Check

- I Spec-driven: yes. II Chris merges: yes. V Contract: unchanged, no schema or migration change.
- VI Tests: removals take their tests with them; a new regression test asserts the button, dialog and undo text are absent in all three feed views. Coverage floor not lowered because the removed code and its tests go together.
- VII Visual QA and recording: required (feed header, phone and desktop, three modes); no mockups needed (minor impact, nothing new drawn).
- VIII, IX, X: not affected.

No violations. Re-check after design: still none.

## Project Structure

### Documentation (this feature)

```text
specs/066-remove-mark-all-read-button/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
└── tasks.md
```

### Source Code (repository root)

```text
apps/client/src/
├── pages/Feed.tsx, MarkAllRead.tsx      # button, confirm dialog removed; UndoBar kept
├── feed/useFeed.ts, counts.ts           # markAllRead, undoMarkAll, undo state, canMarkAll
├── data/feedApi.ts, demoApi.ts          # markAllRead method
apps/client/tests/ (ui, e2e, support-supabase.ts)
tooling/src/recording-scripts.ts         # recording step that clicks Mark all read
```

**Structure Decision**: edit in place; no new files except a regression test.
