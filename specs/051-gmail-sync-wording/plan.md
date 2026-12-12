# Implementation Plan: Say "in sync" instead of "in step" in the Gmail sync offer

**Branch**: `051-gmail-sync-wording` | **Date**: 2026-12-12 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/051-gmail-sync-wording/spec.md`

## Summary

Replace the reader-facing phrase "in step" in the three Gmail sync strings that spec 040 added: the feed notice title and accessible name ("Keep Gmail in sync"), the Settings › Gmail state line ("Gmail sync: on" / "Gmail sync: off") and the return message ("Gmail sync is on. ..."). Update the unit and Playwright tests that look these strings up first (so they fail), then change the strings, tidy code comments and test names that say "in step", and refresh spec 040's documents that quote the old words. No behaviour, layout, style, data or contract change. The exact strings are in [contracts/ui-copy.md](contracts/ui-copy.md).

## Technical Context

**Language/Version**: TypeScript 5 (React 19, Ionic) in `apps/client`

**Primary Dependencies**: none new; `@news-reader/ui` Button unchanged

**Storage**: N/A (no data change)

**Testing**: Vitest + Testing Library (`SyncNotice.test.tsx`, `SettingsGmail.test.tsx`, `useConnection.shell.test.tsx`), Playwright UI suites with axe (`tests/ui/gmail-sync.spec.ts`, `tests/ui/feed-pin-hide.spec.ts`), Snug layout gate

**Target Platform**: web, iOS, Android, desktop (one shared client bundle)

**Project Type**: client app (frontend only)

**Performance Goals**: N/A

**Constraints**: the new strings are no longer than the old ones, so the 390 px phone layout cannot gain wrapping or clipping; Snug must stay at 0 errors

**Scale/Scope**: 3 strings in 3 source files, 5 test files, 1 CSS comment, spec 040 docs

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Status |
|---|---|
| I. Spec-driven | Pass: spec 051 approved by the coordinator under Chris's UI-phase mandate; clarify run |
| II. Chris decides what merges | Pass: Chris merges every PR today; this thread stops at "ready to merge" |
| III. One agent file | Pass: no agent files touched |
| IV. Phases in sequence | Pass: feedback fix within the current phase |
| V. Contract single source of truth | Pass: no contract, migration or worker change |
| VI. Tests first, coverage | Pass: tests updated to the new strings before the code; changed lines are covered by the existing tests |
| VII. Visual QA and recordings | Pass: minor UI impact, no mockups needed (spec Assumptions); visual-qa in light/dark/e-ink, Snug, axe, recording of `/feed?rec=gmail-sync` and `/settings?rec=gmail-sync` |
| VIII-X | Not affected |

Post-design re-check: unchanged, all pass.

## Project Structure

### Documentation (this feature)

```text
specs/051-gmail-sync-wording/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/ui-copy.md
├── checklists/requirements.md
├── visual-qa/report.json   # written during implement
└── tasks.md
```

### Source Code (repository root)

```text
apps/client/
├── src/gmail/SyncNotice.tsx            # notice title + aria-label
├── src/gmail/SyncNotice.test.tsx
├── src/pages/SettingsGmail.tsx         # "Gmail sync: on/off"
├── src/pages/SettingsGmail.test.tsx
├── src/pages/settings/settings.css     # comment only
├── src/auth/useConnection.ts           # SYNC_ON message
├── src/auth/useConnection.shell.test.tsx
├── src/auth/google.ts                  # comments only
└── tests/ui/
    ├── gmail-sync.spec.ts
    └── feed-pin-hide.spec.ts
specs/040-gmail-labels-sync/            # README, contracts/ui-states.md, quickstart.md, design/README.md
```

**Structure Decision**: frontend-only edit in the existing client app; spec 040's docs updated in words with a pointer to spec 051. Spec 040's committed mockup PNGs and visual QA report are historical records and stay as they are.

## Complexity Tracking

No violations.
