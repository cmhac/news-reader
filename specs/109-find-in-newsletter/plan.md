# Implementation Plan: Find in a newsletter

**Branch**: `109-find-in-newsletter` | **Date**: 2026-12-19 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/109-find-in-newsletter/spec.md`

## Summary

A "Find" item in the newsletter reader's ⋯ menu (and Ctrl/Cmd+F on computers while a newsletter is open) opens a slim find bar under the reader's top bar. The app searches the open newsletter from outside: the reading frame is already same-origin on every platform and still runs no scripts (spec 097), so the app walks the frame document's visible text, wraps each match in a display-only `<mark class="nr-find">`, counts them, and moves a "current" class between them. Closing the bar unwraps the marks. No data, contract, schema or network change. One pure module does the matching, one presentational `FindBar` in `packages/ui` draws the bar, and `Letter.tsx` wires them. The frame CSS gets per-mode highlight rules (tint plus outline for light and dark, underline and inverse for e-ink). In e-reader mode, stepping to a match turns to the page that contains it.

## Technical Context

**Language/Version**: TypeScript 5 (strict), React 19

**Primary Dependencies**: Ionic React shell, `@news-reader/ui` (`LetterFrame`, `ActionMenu`, icons, tokens); no new package

**Storage**: none (the search lives in memory while the bar is open, for one newsletter)

**Testing**: Vitest + Testing Library (100% changed lines, 90% floor) for the matcher, hook, bar and `Letter`; Playwright UI suite with axe (`apps/client/tests/ui/find.spec.ts`); Snug layout gate

**Target Platform**: web app, Capacitor shells (iOS, Android), Electron desktop; phone and computer layouts; light, dark, e-ink; e-reader paged mode

**Project Type**: client app in a monorepo (`apps/client`, `packages/ui`)

**Performance Goals**: each keystroke updates highlights and count in under 200 ms for 500 matches (SC-002): one text walk per query, no per-match layout reads except the current match

**Constraints**: the frame keeps running no scripts (FR-010); the sanitised content is unchanged when the bar closes (FR-009, FR-006); matches survive a frame rebuild from a text size, mode or size change (FR-013); the bar fits 320 px wide and stays above the keyboard (FR-012)

**Scale/Scope**: 1 pure module, 1 hook, 1 small UI component, 1 menu item, 1 shortcut, 1 CSS block in the frame stylesheet

## Constitution Check

- I Spec-driven: spec, clarify answers and Chris's approval of spec and mockups (Dec 19) exist. PASS.
- II Chris merges: no merge by agents. PASS.
- III One agent file: untouched. PASS.
- V Contract single source of truth: no table, schema or interface change. PASS (nothing to version).
- VI Tests and coverage: tasks are test-first; 100% on changed lines; regression test for every layout fix. PASS.
- VII Visual QA and recordings: significant UI; mockups approved; visual-qa in light, dark, e-ink at Small and Extra large; recording published as an artifact. PASS (planned).
- VIII Content rules: nothing stored, no ranking, the stored and sanitised HTML is never altered (marks exist only in the live frame and are removed on close). PASS.
- IX Secrets: none. PASS.
- X CI gates: normal frontend scope. PASS.

Post-design re-check: still PASS; no complexity violations.

## Project Structure

### Documentation (this feature)

```text
specs/109-find-in-newsletter/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   └── ui.md
├── design/               # approved mockups (Dec 19)
└── tasks.md              # /speckit-tasks
```

### Source Code (repository root)

```text
packages/ui/src/components/
├── FindBar/              # new: text box, count, previous, next, close (presentational)
└── LetterFrame/          # new optional `find` slot under the bar

apps/client/src/
├── feed/findInLetter.ts  # pure: collect visible text, find matches, mark, clear, current, page of a mark
├── feed/useFindInLetter.ts   # open/query/index state, reapply after a frame rebuild
├── feed/newsletterHtml.ts    # frame CSS for .nr-find per mode
└── pages/Letter.tsx          # "Find" menu item, Ctrl/Cmd+F, FindBar, paged turn to match
apps/client/tests/ui/find.spec.ts   # Playwright: three modes, phone and desktop, text sizes, axe
```

**Structure Decision**: client-only change in the existing monorepo; the generic bar lives in `packages/ui`, behaviour in `apps/client`. The public shared page is untouched.

## Complexity Tracking

No violations.
