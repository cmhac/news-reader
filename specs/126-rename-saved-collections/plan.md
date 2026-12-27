# Implementation Plan: Rename the Saved tab to Collections

**Branch**: `126-rename-saved-collections` | **Date**: 2026-12-27 | **Spec**: [spec.md](spec.md)

## Summary

Change the visible name of one place from "Saved" to "Collections", use "All" where a message means
every saved item, and give the collection page's ⋯ button a selector specific enough to keep it at
the right edge.

## Technical Context

**Language/Version**: TypeScript, React, CSS

**Primary Dependencies**: Ionic React app (`apps/client`), `packages/ui`

**Storage**: N/A (no schema, contract or data change)

**Testing**: Vitest, Playwright (phone and desktop projects), Snug, axe

**Target Platform**: web, installed web app, Android, iOS, desktop

**Project Type**: client UI change

**Performance Goals**: N/A

**Constraints**: the label fits five bottom tabs on a narrow phone at the largest text size

**Scale/Scope**: about 8 source files and their tests

## Constitution Check

- Spec first: passes. Chris approved the spec and wording on Dec 27.
- Tests first and coverage: passes; wording tests change to the new wording and one layout test is
  added.
- Visual QA, recording and `ui-copy`: required, and planned.
- Contract: untouched.

## Project Structure

```text
packages/ui/src/components/navItems.ts        # tab and sidebar label
packages/ui/src/snapshots/SnapshotApp.tsx     # snapshot labels
apps/client/src/pages/SavedHome.tsx           # title, region name
apps/client/src/pages/Saved.tsx               # back control, delete notice, pager name
apps/client/src/pages/useFiling.tsx           # unsave messages
apps/client/src/pages/CollectionMenu.tsx      # delete confirmation
apps/client/src/pages/StopFollowing.tsx       # kept newsletters note
apps/client/src/pages/collections.css         # ⋯ position
apps/client/tests/ui/saved-collections.spec.ts
tooling/src/recording-scripts.ts              # click targets named "Back to Saved" and "Saved"
```

**Structure Decision**: edit in place. File names, component names, the `saved` place id and
`/saved` addresses stay, so links and stored data are unaffected.
