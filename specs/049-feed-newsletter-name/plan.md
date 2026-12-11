# Implementation Plan: Newsletter name without the "Letter" label in the feed

**Branch**: `049-feed-newsletter-name` | **Date**: 2026-12-11 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/049-feed-newsletter-name/spec.md`

## Summary

The feed card component (`packages/ui` FeedItem) builds its source line with `labelFor()`, which returns `Letter · <name>` for newsletters. Change it to return just the name, and add a visually hidden "Newsletter" (the shared `nr-sr-only` class, already used for "Unread") before the source line on newsletter cards only. Unit tests in `FeedItem.test.tsx` change first; a Playwright UI test in `apps/client/tests/ui/` checks the rendered feed in light, dark and e-ink.

## Technical Context

**Language/Version**: TypeScript 5, React 19 (existing `packages/ui` and `apps/client`)

**Primary Dependencies**: none new

**Storage**: N/A (no data or contract change)

**Testing**: Vitest + Testing Library (`packages/ui`), Playwright UI suite with axe (`apps/client/tests/ui/`), Snug layout gate

**Target Platform**: web, iOS, Android, desktop (one shared client)

**Project Type**: client UI component change

**Performance Goals**: N/A (removes text)

**Constraints**: 100% coverage on changed lines; package coverage floors unchanged

**Scale/Scope**: one component, one helper, tests

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- I Spec-driven: spec 049, approved (coordinator under the UI phase mandate). Pass.
- II Merging: Chris's blanket permission for Dec 11 PRs (attached in thread). Merge only after CI summary passes on the final head. Pass.
- V Contract: no schema, migration or worker interface change. Pass.
- VI Tests first: unit and UI tests change before the code. Pass.
- VII Visual QA and recording: minor UI change; visual-qa skill in light, dark, e-ink; recording artifact linked on the PR. Mockups made and approved. Pass.
- VIII Content rules: unaffected. Pass.

Post-design re-check: unchanged, pass.

## Project Structure

### Documentation (this feature)

```text
specs/049-feed-newsletter-name/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/feed-item-source-line.md
├── design/            # mockups (approved)
├── visual-qa/         # report.json (implement step)
└── tasks.md
```

### Source Code (repository root)

```text
packages/ui/src/components/FeedItem/
├── FeedItem.tsx        # labelFor(): newsletter -> name only; hidden "Newsletter" cue
└── FeedItem.test.tsx   # updated unit tests
apps/client/tests/ui/
└── feed-newsletter-name.spec.ts   # new UI test (all modes, axe)
```

**Structure Decision**: change stays inside the existing FeedItem component; the client feed model (`apps/client/src/feed/model.ts`) already passes the plain newsletter name and needs no change.

## Complexity Tracking

None.
