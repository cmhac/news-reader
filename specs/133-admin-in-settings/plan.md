# Implementation Plan: Move Admin into Settings

**Branch**: `133-admin-in-settings` | **Date**: 2026-12-27 | **Spec**: [spec.md](spec.md)

## Summary

Remove the Admin place from the shared navigation components, add an Admin button to the Settings title row for administrators, give the Admin title row the standard back arrow, and count `/admin` as part of Settings in the navigation.

## Technical Context

**Language/Version**: TypeScript, React (Ionic client), `packages/ui`

**Primary Dependencies**: existing `AdminIcon`, `CountBadge`/`badgeText`, `BackButton`, `useRequests`

**Storage**: N/A

**Testing**: Vitest (both packages), Playwright with axe, Snug

**Target Platform**: web, installed web app, Android, iOS, desktop

**Constraints**: no access-rule or contract change; 320 px wide and the largest font size must fit

## Constitution Check

Passes. Spec-driven (I), tests first and coverage (VI), visual QA, recording and copy review (VII). No contract change (V). No violations. No re-check findings after design.

## Project Structure

```text
packages/ui/src/components/navItems.ts, NavTabs/, NavSidebar/   # drop the Admin place and the `admin` prop
packages/ui/src/snapshots/SnapshotApp.tsx                        # drop the administrator tabs sample
packages/ui/src/index.ts                                         # export AdminIcon
apps/client/src/shell/AppShell.tsx                               # /admin counts as Settings
apps/client/src/pages/Settings.tsx, settings/                    # title row and Admin button
apps/client/src/pages/Admin.tsx, admin/admin.css                 # back arrow in the title row
apps/client/tests/ui/, unit tests                                # updated and new
```

**Structure Decision**: changes stay in the existing shell, pages and navigation components.

## Dependencies

PR 235 (spec 125) merges first. Its header row is adopted by merging main before this is marked ready, and its test that reads the nav tabs is updated to cover Admin from Settings.
