# Tasks: Pre-paint display mode ground

**Input**: Design documents from `specs/030-prepaint-mode-ground/`

**Prerequisites**: plan.md, spec.md, research.md, quickstart.md

**Tests**: Required by the constitution (VI): tests first.

## Format: `[ID] [P?] [Story] Description`

## Phase 1: Setup

- [X] T001 Confirm `apps/client/vercel.json` sets no Content-Security-Policy that would block an inline script, and record the result in research.md R1 (specs/030-prepaint-mode-ground/research.md)

## Phase 2: Foundational

None: no shared code changes.

## Phase 3: User Story 1 - The chosen mode shows from the first frame (Priority: P1) 🎯 MVP

**Goal**: A stored Light, Dark or E-ink choice sets the ground and `data-mode` before the app starts. With no choice the page follows the device as today.

**Independent Test**: quickstart.md steps 1 and 2 with a stored mode and no address mode.

### Tests for User Story 1

- [X] T002 [P] [US1] Write the drift test in apps/client/src/settings/prePaint.test.ts. It reads apps/client/index.html, extracts the inline pre-paint script, and runs it in jsdom for stored values none, system, light, dark, eink and junk, and with refused storage. Each time, `data-mode` must equal `effectiveMode('', cachedTheme(store))`, and the script must never throw (FR-001, FR-003, FR-004, FR-005, FR-008)
- [X] T003 [P] [US1] In the same file, check that the inline `html[data-mode=…]` colours equal `tokens` light, dark and eink `--nr-color-ground`, and that the `prefers-color-scheme` fallback rule is kept (FR-002, FR-006)
- [X] T004 [P] [US1] Write the Playwright regression test in apps/client/tests/ui/prepaint.spec.ts. It blocks the app's entry module, seeds `nr.mode` with addInitScript, and checks the computed html background and `data-mode` for Dark and E-ink on a light scheme, Light on a dark scheme, and nothing stored on each scheme (US1 scenarios 1-4, SC-001)

### Implementation for User Story 1

- [X] T005 [US1] Add the inline classic script to `<head>` in apps/client/index.html: read a stored `nr.mode` of light, dark or eink and set `data-mode` on `<html>`, all inside try/catch (FR-001, FR-004, FR-005, FR-007)
- [X] T006 [US1] Add the `html[data-mode='light'|'dark'|'eink']` ground rules after the existing media query in the inline `<style>` of apps/client/index.html, keeping the media query (FR-002, FR-003, FR-006)

## Phase 4: User Story 2 - An address mode wins before paint too (Priority: P2)

**Goal**: A known `?mode=` beats the stored mode before paint, and an unknown one is ignored.

**Independent Test**: quickstart.md step 2, the `?mode=eink` case.

- [X] T007 [P] [US2] Extend apps/client/src/settings/prePaint.test.ts with address modes light, dark, eink and junk crossed with every stored value, compared with `effectiveMode(search, cachedTheme(store))` (FR-001, FR-004)
- [X] T008 [P] [US2] Extend apps/client/tests/ui/prepaint.spec.ts: `?mode=eink` with a stored Dark gives white and `data-mode="eink"` before the app starts (US2 scenario 1)
- [X] T009 [US2] Make the inline script in apps/client/index.html read a known `?mode=` first (FR-001)

## Phase 5: Polish & Cross-Cutting Concerns

- [X] T010 Run the visual-qa skill on the key routes in light, dark and e-ink, run `pnpm gate snug`, and write specs/030-prepaint-mode-ground/visual-qa/report.json with `pnpm gate qa-report --write`
- [X] T011 Record with `pnpm record:ui`, publish the recordings artifact, comment the link on the PR, and run `pnpm record:link`
- [X] T012 Run quickstart.md steps 1-2 and confirm SC-002 (refused storage still loads) and SC-003 (no new request) in the Playwright test's request log

## Dependencies & Execution Order

- T001 first. Within US1, T002-T004 (tests, parallel) come before T005-T006. US2 depends on US1's script existing: T007-T008, then T009. Polish comes last.

## Parallel Example: User Story 1

```text
T002, T003 and T004 touch the two test files and can be written together.
```

## Implementation Strategy

US1 alone fixes the reported flash (stored mode). US2 makes recordings and address modes agree. Both are small enough to ship in one PR.
