# Implementation Plan: Back from a source returns to the previous page

**Branch**: `088-back-to-previous-page` | **Date**: 2026-12-15 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/088-back-to-previous-page/spec.md`

## Summary

When Sources (outlet rows, newsletter rows) or the outlet request page opens a one-source feed, it passes a small piece of router location state, the origin: the page to return to and how many history entries lie between that page and the feed. The feed header's existing back chevron reads the origin. With one, it closes the source menu and steps back that many entries in the history, so the reader lands on the page they left with no duplicate entry and no loop; its accessible name says where it goes. Without one (the feed's own "Sources ▾" menu, a direct link, a reload with nothing remembered) it behaves exactly as in spec 048. Opening a newsletter letter from the one-source feed and coming back to the list each push an entry, so they carry the origin forward with one more step.

## Technical Context

**Language/Version**: TypeScript 5 (React 19 client, Vite)

**Primary Dependencies**: react-router-dom (location state, `navigate(-n)`), `@news-reader/ui` (unchanged)

**Storage**: N/A. The origin lives in the browser history entry's state, so it survives a reload and dies with the tab. No data or contract change.

**Testing**: Vitest + Testing Library (`Feed.test`, `Sources` tests, a new `nav/origin` unit test), Playwright UI suite (`tests/ui/back-to-origin.spec.ts`) including history length checks, Snug and axe

**Target Platform**: Web, and the same bundle in the Capacitor and Electron shells

**Project Type**: Web/mobile client (`apps/client`)

**Performance Goals**: N/A

**Constraints**: No visual change (same chevron, 44 px target, ink focus ring); light, dark, e-ink unchanged

**Scale/Scope**: One new tiny module, three navigation call sites on Sources/Request, the back handler and letter navigations in Feed

## Constitution Check

- I. Spec-driven: spec 088 on branch `088-back-to-previous-page` via the git extension; skills run. PASS
- II. Chris merges: no agent merges without his explicit permission naming this PR. PASS
- III. One agent file: untouched. PASS
- IV. Phases: UI phase work. PASS
- V. Contract: no contract, migration or worker change. PASS
- VI. Tests first, coverage floors, 100% on changed lines, regression tests. PASS (tasks order tests first)
- VII. Visual QA and recordings: the look does not change, but the behavior is a screen flow; run visual-qa on the one-source feed, Sources and Discover, and publish a recording of the flows. No mockups (UI impact minor, nothing new to draw). PASS
- VIII. Content rules: nothing stored. PASS
- IX, X. Secrets and gates: nothing new. PASS

Re-check after design: unchanged, PASS.

## Project Structure

### Documentation

```text
specs/088-back-to-previous-page/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── README.md
├── checklists/requirements.md
└── tasks.md   # from /speckit-tasks
```

### Source Code

```text
apps/client/src/
├── nav/origin.ts            # new: Origin type, reading it from location state, labels
├── nav/origin.test.ts       # new
├── pages/Feed.tsx           # back handler and label; carry origin through letter navigations
├── pages/Sources.tsx        # pass origin when opening a source and from the request page
└── pages/*.test.tsx         # Feed, Sources tests
apps/client/tests/ui/back-to-origin.spec.ts   # new: real history behavior
```

**Structure Decision**: Client-only change; a small `nav/` module keeps the origin's shape in one place.

## Complexity Tracking

No violations.
