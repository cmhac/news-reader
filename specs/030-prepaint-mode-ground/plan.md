# Implementation Plan: Pre-paint display mode ground

**Branch**: `030-prepaint-mode-ground` | **Date**: 2026-12-10 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/030-prepaint-mode-ground/spec.md`

## Summary

Add a tiny inline script to `apps/client/index.html`, run before the body is parsed. It picks the mode the way the app does: a known `?mode=` first, then the `nr.mode` value spec 024 stores on the device, ignoring "system" and unknown values. It sets `data-mode` on `<html>`, the same attribute `applyMode` sets. Its whole body is wrapped in `try`/`catch`, so refused storage falls back to today's behaviour. Three CSS rules in the existing inline `<style>` map `html[data-mode]` to the design system's ground colours, keeping the device-scheme media query for "no mode" and for scripts off. When the app starts, `applyDisplayMode` sets the same value, so nothing changes visibly. A Vitest drift test runs the inline script from the real `index.html` in jsdom for every combination of address mode, stored value, refused storage and device scheme. It compares the result with `effectiveMode`, and compares the inline ground colours with `tokens.ts`. A Playwright regression test blocks the app bundle and checks the ground and mode before the app starts.

## Technical Context

**Language/Version**: TypeScript (repo pin) for tests; plain ES5-safe JavaScript in the inline script (no build step touches it).

**Primary Dependencies**: None new. Uses `effectiveMode`/`cachedTheme` (apps/client/src/settings/displayMode.ts) and `tokens` (packages/ui) as the reference in tests.

**Storage**: Reads the existing `localStorage` key `nr.mode` (spec 024). No writes.

**Testing**: Vitest (jsdom) drift test in `apps/client/src/settings/`; Playwright UI regression test in `apps/client/tests/ui/` with the app bundle blocked; Snug and axe on key routes unchanged; `pnpm record:ui`.

**Target Platform**: Web client (evergreen browsers), phone and desktop, light, dark, e-ink.

**Project Type**: Web client (`apps/client`).

**Performance Goals**: No network request and no measurable delay before first paint (a few lines of inline script).

**Constraints**: Must never throw. Must keep the no-script fallback. Must not change behaviour after the app starts. The page has no Content-Security-Policy header today (`apps/client/vercel.json`), so an inline script is allowed. No raw colours in `packages/ui`: the colours live only in `index.html`, as they already do, and the test ties them to the tokens.

**Scale/Scope**: One HTML file, two test files.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Check | Status |
| --- | --- | --- |
| I. Spec-driven | specify and clarify run on 030-prepaint-mode-ground; spec approved by the coordinator under Chris's UI-phase mandate | Pass |
| II. Chris decides what merges | Merge only with explicit permission naming this PR (coordinator relays Chris's) | Pass |
| III. One agent file | No agent files touched | Pass |
| IV. Phases in sequence | UI phase; specs 024 and 026 merged | Pass |
| V. Contract | No contract, schema, migration or worker change | Pass |
| VI. Tests and coverage | Tests first; floors unchanged | Pass |
| VII. Visual QA and recordings | visual-qa in three modes; recordings published and linked | Pass |
| VIII. Content rules | No copy change | Pass |
| IX. Secrets | None | Pass |
| X. Same gates everywhere | No gate changed | Pass |

Post-design re-check: unchanged, all pass.

## Project Structure

### Documentation (this feature)

```text
specs/030-prepaint-mode-ground/
├── plan.md
├── research.md
├── quickstart.md
├── checklists/requirements.md
├── visual-qa/report.json
└── tasks.md
```

### Source Code (repository root)

```text
apps/client/
├── index.html                              # inline pre-paint script + html[data-mode] ground rules
├── src/settings/prePaint.test.ts           # drift test: inline script vs effectiveMode, colours vs tokens
└── tests/ui/prepaint.spec.ts               # ground and mode before the app bundle runs
```

**Structure Decision**: The rule stays in `index.html` because it must run before any module loads. Drift is prevented by testing the real file against the app's own functions, not by sharing code.

## Complexity Tracking

None.
