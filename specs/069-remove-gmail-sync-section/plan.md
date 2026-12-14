# Implementation Plan: Remove the Gmail sync section from Settings

**Branch**: `069-remove-gmail-sync-section` | **Date**: 2026-12-14 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/069-remove-gmail-sync-section/spec.md`

## Summary

Delete the "Gmail sync: on/off" block (and its Turn on button) from `SettingsGmail`, remove the CSS that styled it, and update the tests that asserted it. No data, contract, worker or feed-notice change. The feed notice (`SyncNotice`) is the only path to turn sync on.

## Technical Context

**Language/Version**: TypeScript, React (Ionic), in `apps/client`

**Primary Dependencies**: existing `@news-reader/ui`; nothing added

**Storage**: N/A (no database or contract change)

**Testing**: Vitest component tests (`SettingsGmail.test.tsx`), Playwright UI spec (`tests/ui/gmail-sync.spec.ts`), Snug and axe in CI

**Target Platform**: web, iOS, Android, desktop (one shared client)

**Project Type**: web app (monorepo)

**Performance Goals**: N/A

**Constraints**: sync behavior, the feed notice and the "Gmail sync is on." return message (spec 051) stay unchanged

**Scale/Scope**: one component, one CSS block, two test files, one recording script

## Constitution Check

- I Spec-driven: spec 069, approved by the coordinator. Pass.
- II Chris merges: yes. Pass.
- V Contract: untouched. Pass.
- VI Tests first: update the failing assertions before the code; every removed assertion is replaced by one that the block is absent. Pass.
- VII UI: minor change; visual QA in light, dark and e-ink, and a recording. No mockup (pure removal). Pass.
- VIII/IX/X: no content, secret or CI change. Pass.

No violations, so no complexity table.

## Project Structure

### Documentation (this feature)

```text
specs/069-remove-gmail-sync-section/
├── plan.md
├── research.md
├── quickstart.md
├── tasks.md        # from /speckit-tasks
└── visual-qa/      # report written before the push
```

No data-model.md or contracts/: nothing in the data or contract changes.

### Source Code (repository root)

```text
apps/client/src/pages/SettingsGmail.tsx            # remove the sync block and unused imports
apps/client/src/pages/settings/settings.css         # remove .nr-gmail-sync rules
apps/client/src/pages/SettingsGmail.test.tsx        # sync-line tests become "no sync text" tests
apps/client/tests/ui/gmail-sync.spec.ts             # Settings scenarios become absence checks
tooling/src/recording-scripts.ts                    # '/settings?rec=gmail-sync' kept only if still useful
```

**Structure Decision**: edit in place; no new files in the app.
