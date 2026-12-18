# Implementation Plan: Font size setting

**Branch**: `097-font-size-setting` | **Date**: 2026-12-17 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/097-font-size-setting/spec.md`

## Summary

One four-step text size (Small 90%, Default 100%, Large 120%, Extra large 145%) for the whole app, kept on each device and never sent to the server. The design tokens already size text in `rem`; the change multiplies only the text tokens by a single `--nr-text-scale` custom property on the page root, so icons, logos, thumbnails and spacing keep their size and rows and buttons grow with their text. Newsletters render in a sandboxed frame with their own CSS, so the frame's own base sizes are scaled and the sender's absolute font sizes are rewritten at sanitize time (the same pass pattern as the dark-mode colour rewrite, spec 041). One `TextSizeSlider` control (a native range input with four stops) appears in Settings (Display) and in the newsletter ⋯ menu (`ActionMenu` gains a `footer` slot), both bound to one `useTextSize` hook that stores the step in `localStorage`. Client-only: no schema, migration or contract change.

## Technical Context

**Language/Version**: TypeScript 5 (strict), React 19

**Primary Dependencies**: Ionic React shell, React Router, `@news-reader/ui` (tokens, `ActionMenu`, `LetterFrame`, `RadioRow`), DOMPurify (existing newsletter sanitizer)

**Storage**: the device's `localStorage` (`nr.textSize`), same mechanism as the display mode copy (`nr.mode`); nothing on the server

**Testing**: Vitest + Testing Library (100% changed lines, 90% floor), Playwright UI suite with axe (`apps/client/tests/ui/`), Snug layout gate at all four steps

**Target Platform**: web app, Capacitor shells (iOS, Android), Electron desktop; phone and computer layouts; light, dark, e-ink

**Project Type**: client app in a monorepo (`apps/client`, `packages/ui`)

**Performance Goals**: a step change repaints at once (one custom property write for the app, one frame rebuild for a newsletter, under 150 ms on a typical newsletter)

**Constraints**: no clipped or overlapping text and no sideways scroll at any step in any mode (FR-013); targets stay 44 px; images and icons keep their size (FR-014); the newsletter keeps the reader's place when the size changes (FR-005)

**Scale/Scope**: about 12 text tokens, 3 stray `rem` font rules in `app.css`, 1 newsletter sanitize pass, 2 controls, 1 hook

## Constitution Check

- I Spec-driven: spec, clarify answers and approved mockups exist. PASS.
- II Chris merges: no merge by agents. PASS.
- III One agent file: untouched. PASS.
- V Contract single source of truth: no table, schema or interface change; the value never leaves the device. PASS (nothing to version).
- VI Tests and coverage: tasks are test-first; 100% on changed lines; regression tests for every layout fix. PASS.
- VII Visual QA and recordings: significant UI; mockups approved by Chris (Dec 17); visual-qa in light, dark, e-ink at Small and Extra large, recordings published as an artifact. PASS (planned).
- VIII Content rules: no stored article text, no ranking change; newsletter HTML is still sanitized and the font rewrite runs inside that pass. PASS.
- IX Secrets: none involved. PASS.
- X CI gates: normal frontend scope. PASS.

Post-design re-check: still PASS; no complexity violations.

## Project Structure

### Documentation (this feature)

```text
specs/097-font-size-setting/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   └── text-size.md
├── design/               # approved mockups (Dec 17)
└── tasks.md              # /speckit-tasks
```

### Source Code (repository root)

```text
packages/ui/src/
├── tokens/tokens.ts            # text tokens x --nr-text-scale; tokens.css regenerated
├── components/TextSizeSlider/  # new: native range, four stops, A and A labels, step name
└── components/ActionMenu/      # new optional `footer` slot (not part of arrow navigation)
packages/ui/src/components/LetterFrame/  # passes the slider into the menu footer

apps/client/src/
├── settings/useTextSize.ts     # step state, localStorage, applies --nr-text-scale, cross-tab sync
├── settings/textSize.ts        # steps table, parse/store helpers (pure)
├── shell/AppContext.tsx        # exposes the text size beside `display`
├── pages/settings/SettingsTextSize.tsx   # Settings block with sample paragraph
├── pages/Letter.tsx, SharedLetter.tsx, feed/useFeed...  # pass the scale to the newsletter
├── feed/newsletterHtml.ts      # frame base sizes x scale
├── feed/fontScale.ts           # sanitize-time rewrite of the sender's font sizes
├── ereader/useFeedPager.ts     # re-measure pages when the scale changes (test only if no change needed)
└── app.css                     # 3 stray rem font rules use the token
apps/client/index.html          # early apply of the stored size (no flash), like the mode
apps/client/tests/ui/text-size.spec.ts      # Playwright at all four steps, three modes
```

**Structure Decision**: client-only change in the existing monorepo; the shared control and token change live in `packages/ui`, behaviour and storage in `apps/client`. No new package.

## Complexity Tracking

No violations.
