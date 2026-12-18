# Implementation Plan: Admin users actions menu

**Branch**: `099-admin-users-actions-menu` | **Date**: 2026-12-18 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/099-admin-users-actions-menu/spec.md`

## Summary

Replace the row of buttons under each account on the Admin Users tab with the shared `ActionMenu` (⋯ button and menu, spec 057, used by Sources outlet rows). The set of actions per viewer is unchanged; only their order (Make admin last) and presentation change. Confirmation sheets are untouched.

## Technical Context

**Language/Version**: TypeScript, React (Ionic client)

**Primary Dependencies**: `@news-reader/ui` `ActionMenu`

**Storage**: N/A (no database or contract change)

**Testing**: Vitest + Testing Library (`Admin.users.test.tsx`), Playwright UI suite (`tests/ui/admin.spec.ts`), Snug, axe

**Target Platform**: Web, iOS, Android, desktop shells (same client)

**Project Type**: web app (monorepo client)

**Constraints**: menu stays on screen at phone width; keyboard and screen reader operable (already provided by `ActionMenu`)

**Scale/Scope**: one file (`UsersTab.tsx`) plus tests and a little CSS

## Constitution Check

- I Spec-driven: yes (this spec). II Chris merges: yes.
- V Contract: no change. VI Tests first, 100% on changed lines: existing tests are rewritten for the menu before the code changes.
- VII Visual QA and recording: required (UI impact minor, no mockups needed); run visual-qa in light, dark and e-ink, publish a recording.
- VIII Content rules: unaffected.

No violations; Complexity Tracking not needed.

## Project Structure

```text
specs/099-admin-users-actions-menu/   spec, plan, research, data-model, quickstart, tasks, visual-qa
apps/client/src/pages/admin/UsersTab.tsx        menu instead of buttons, new order
apps/client/src/pages/admin/admin.css           place the menu in the account head
apps/client/src/pages/Admin.users.test.tsx      unit tests for the menu
apps/client/tests/ui/admin.spec.ts              UI test steps open the menu first
```

**Structure Decision**: edit the existing Users tab; reuse `ActionMenu` unchanged.
