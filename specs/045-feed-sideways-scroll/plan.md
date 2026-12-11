# Implementation Plan: Feed never scrolls sideways

**Branch**: `045-feed-sideways-scroll` | **Date**: 2026-12-11 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/045-feed-sideways-scroll/spec.md`

## Summary

Feed item text parts other than the headline and source label have no rule for breaking long unbroken runs, so one newsletter preview with a 132-character link widens the feed's scroll area (issue #81). The fix gives every text part of the shared feed card (`packages/ui` `FeedItem.css`) `overflow-wrap: anywhere`, and, per the coordinator's request, sets `min-width: 0` on the one flex child in the card that lacked it (the source label beside the logo), so a long string can never set the card's minimum width. A new Playwright UI test loads a feed whose every text field holds 150-character unbroken strings and asserts the scroll area is exactly as wide as its visible width at desktop and phone sizes, in light, dark and e-ink, with axe clean. No `overflow-x: hidden`, no clipping (research.md R1, R2).

## Technical Context

**Language/Version**: CSS; TypeScript 5 for the Playwright test.

**Primary Dependencies**: none new.

**Storage**: N/A (no contract, migration or data change).

**Testing**: Playwright UI suite with axe (`apps/client/tests/ui/`), using the existing `stubSupabase({ feed })` option to serve long-string rows; Snug layout gate; visual QA report.

**Target Platform**: web and the Capacitor and Electron shells (same pages).

**Project Type**: shared UI package + client app.

**Performance Goals**: none.

**Constraints**: touch only `packages/ui/src/components/FeedItem/FeedItem.css`, one new test file and this spec folder, so the parallel spec 043 (feed screen) does not collide. Never hide overflow or clip text.

**Scale/Scope**: about 10 changed CSS lines, one new test file.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Check | Status |
|-----------|-------|--------|
| I Spec-driven | specify, clarify, plan, tasks, analyze, implement, converge on `045-feed-sideways-scroll` | Pass |
| II Chris decides merges | Chris approved today's merges once CI summary passes on the final head (coordinator relay); the thread reports the permission it relied on | Pass |
| III One agent file | No agent file change | Pass |
| IV Phases | UI phase bug fix | Pass |
| V Contract | No contract change | Pass (N/A) |
| VI Tests first | The new UI test is written and seen failing before the CSS change; bug fix adds a regression test | Pass |
| VII Visual QA + recordings | visual-qa skill in light, dark, e-ink; `pnpm record:ui`; artifact link on the PR. UI impact minor: no mockups | Pass |
| VIII Content rules | Unaffected | Pass |
| IX Secrets | None | Pass |
| X Same gates | Lefthook + CI unchanged | Pass |

Post-design re-check: unchanged, all pass.

## Project Structure

### Documentation (this feature)

```text
specs/045-feed-sideways-scroll/
├── README.md
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/ui.md
├── checklists/requirements.md
├── visual-qa/report.json   # written during implement
└── tasks.md
```

### Source Code (repository root)

```text
packages/ui/src/components/FeedItem/
└── FeedItem.css                        # overflow-wrap on time, dek, link host/title; min-width: 0 on the label beside the logo

apps/client/tests/ui/
└── feed-no-sideways-scroll.spec.ts     # new regression test (desktop + phone projects, light/dark/eink)
```

**Structure Decision**: The card is the shared `FeedItem` component in `packages/ui`, so the fix lives in its stylesheet and reaches every screen that draws feed cards. The test lives with the client's other Playwright UI suites because it needs the real feed screen and its scroll area.

## Complexity Tracking

No violations.
