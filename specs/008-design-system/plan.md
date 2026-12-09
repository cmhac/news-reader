# Implementation Plan: Design system

**Branch**: `008-design-system` | **Date**: 2026-12-09 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/008-design-system/spec.md`

## Summary

Build direction F "Kinds" once, in a new workspace package `packages/ui` (`@news-reader/ui`): design tokens as CSS custom properties for three modes (light, dark, e-ink) that also theme Ionic, and a small set of React components built only from those tokens: `FeedItem` (article, newsletter and Bluesky kinds), `SourceLabel`, `WebViewFrame` (with the newsletter image prompt), `NavTabs` and `NavSidebar`, `EmptyState` and `ErrorState`, plus two supporting pieces the mockups use (`Button`, `SourceRow`). Each component gets a snapshot page rendered in every mode at phone and desktop width, covered by Vitest, Playwright, axe and Snug. The approved Design artifact and its PNG copies in `design/` are the visual reference. Decisions and alternatives are in [research.md](research.md).

## Technical Context

**Language/Version**: TypeScript 5 on Node 22, React 19, as `apps/client`

**Primary Dependencies**: `@ionic/react` 9 (peer, already pinned in the client), `@fontsource-variable/literata` and `@fontsource-variable/schibsted-grotesk` 5.3.1 (both OFL-1.1, checked on npm Dec 9). No other runtime dependency.

**Storage**: N/A. Components take props only; no data access.

**Testing**: Vitest and Testing Library for components and a contrast test over the token table; Playwright with axe and Snug over the snapshot pages. Tests are written before the components.

**Target Platform**: web, iOS and Android through Capacitor, Electron desktop (all render the same web components).

**Project Type**: shared UI library inside the monorepo (`packages/ui`).

**Performance Goals**: no animation in e-ink mode; no layout shift when an item flips from unread to read (FR-015); fonts are variable, latin subset only, to keep the font payload small.

**Constraints**: no hard-coded colour, size or spacing outside tokens (FR-007), enforced by a lint test; no orange, vermilion or coral (FR-018); dark ground exactly `#000000`; e-ink uses only `#000000` and `#FFFFFF`; text scales to the largest accessibility size without clipping (FR-010); no change to the contract, migrations or other features' files (FR-013) except the two small registrations listed under Changes outside this feature.

**Scale/Scope**: 9 components, 3 modes, 2 widths, about 7 snapshot pages, 12 token groups.

## Constitution Check

| Principle | Result |
| --- | --- |
| I Spec-driven | Pass: real specify and clarify skills on the numbered branch `008-design-system`; plan, tasks and analyze follow. |
| II Humans merge | Pass: Chris merges PR #14. |
| III One agent file | Pass: no AGENTS.md; the design-mockups skill text is updated (FR-012), CLAUDE.md untouched. |
| IV Phases | Pass: phase 1, runs beside data-contract (merged). |
| V Shared contract | Pass: no contract, migration or worker change. Item kinds are mirrored from the merged `item-news`, `item-newsletter` and `item-bluesky` schemas by value in fixtures, not redefined. The per-sender image setting is a contract request for the wiring feature, not for this one. |
| VI Tests and coverage | Pass: tests first; a new `ui` coverage floor at 100%/100%/100% like the client; 100% on new lines. |
| VII UI visual QA and recordings | Applies in full: Snug, axe, Playwright UI suites, visual-qa in all three modes, a recording published as an artifact and linked on the PR. Mockups are approved (Dec 9). |
| VIII Content rules | Pass: the web view frame shows publisher content as the publisher sets it, stores nothing, and the newsletter image prompt matches the newsletter rules. |
| IX Secrets | Pass: none involved. |
| X Gates the same everywhere | Pass: no gate is bypassed; `ui` joins the existing scopes (`frontend` already lists `packages/ui/**`). |

Re-check after design: no violations. The one thing to watch is the gates' hard wiring to `apps/client` (see Changes outside this feature).

## Project Structure

### Documentation (this feature)

```text
specs/008-design-system/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── tokens.md
│   └── components.md
├── design/            # approved mockup README and PNG exports
├── checklists/
└── tasks.md           # /speckit-tasks
```

### Source Code (repository root)

```text
packages/ui/
├── package.json                 # @news-reader/ui, scripts: lint, typecheck, test
├── tsconfig.json
├── vitest.config.ts
├── src/
│   ├── index.ts                 # public exports
│   ├── tokens/
│   │   ├── tokens.ts            # the one table of token values per mode
│   │   ├── build-css.ts         # tokens.ts -> tokens.css (generated, checked in)
│   │   ├── tokens.css           # generated; never hand-edited
│   │   ├── contrast.ts          # WCAG ratio helper used by tests
│   │   └── mode.ts              # applyMode(root, mode), readMode
│   ├── fonts.css                # @fontsource imports, latin subset
│   ├── components/
│   │   ├── FeedItem/            # FeedItem.tsx, .css, .test.tsx
│   │   ├── SourceLabel/
│   │   ├── WebViewFrame/        # frame, ImagePrompt
│   │   ├── NavTabs/  NavSidebar/
│   │   ├── EmptyState/  ErrorState/
│   │   ├── Button/  SourceRow/
│   ├── snapshots/               # one page per component, all modes and widths
│   │   ├── SnapshotIndex.tsx  FeedItemSnapshot.tsx  ...
│   │   └── fixtures.ts          # realistic sample content (no lorem ipsum)
│   └── guards/                  # tests that scan CSS/TSX for raw colours and sizes
└── tests/ui/                    # Playwright specs for the snapshot pages (axe, regression)
```

**Structure Decision**: one new package, `packages/ui`, exactly as the constitution and the plan doc name it. Snapshot pages live in the package and are mounted by the client under a dev-only route, so they are served by the already-wired dev server on port 5173 and run through the existing Snug and Playwright gates.

### Changes outside this feature (need the coordinator)

CLAUDE.md says to ask rather than edit other features' files. These are the only two touches, both small, and both are requested through the coordinator before the task that needs them:

1. `apps/client`: add the `@news-reader/ui` workspace dependency, import `tokens.css` and `fonts.css` in `main.tsx`, and register a dev-only `/__ui/:component` route that renders the package's snapshot pages. The client's existing `/article/:id` page and its fixtures are not touched here; because there is no detail page (FR-016), the client feature removes it when it wires `WebViewFrame`.
2. `tooling/src/routes.ts`: add the snapshot routes and the `?mode=dark` variant to the layout-gate lists, and add `ui` to `tooling/coverage-floors.json`. Until then Snug covers the snapshots only through the client's existing routes, which is not enough, so this blocks finishing the feature.

## Design

### Tokens

`tokens.ts` holds every value once, keyed by mode. `build-css.ts` writes `tokens.css`; a test fails when the checked-in file differs from a fresh build. Mode is the `data-mode` attribute on `<html>` (`light`, `dark`, `eink`). With no attribute, the CSS follows the device (`prefers-color-scheme`). An explicit attribute always wins, so a device in dark mode with e-ink chosen renders e-ink. The Ionic variables (`--ion-background-color`, `--ion-text-color`, `--ion-toolbar-*`, `--ion-item-*` and the font family) are set from the same tokens, so Ionic and system components share colour, type and spacing (spec US2 scenario 6).

Values (from the approved direction): see [contracts/tokens.md](contracts/tokens.md). Spacing is a 4px scale in `rem`; type sizes in `rem` so they follow the reader's text-size setting.

### Components

Every component takes plain props and has no data access. `FeedItem` takes `kind` (`article`, `newsletter`, `bluesky`), `read`, `time`, `source`, `headline`, optional `image`, `dek` and `link` card, and renders the kind's shape: image card for articles (lead and compact variants), flush-left text for the other two, the time above the source label, and the unread side bar. A read item keeps the same box, so nothing reflows. `WebViewFrame` renders only the frame chrome and a content slot; loading, sanitising and network behaviour belong to the client feature. Full props are in [contracts/components.md](contracts/components.md).

### E-ink

The `eink` mode redefines tokens to `#000000` and `#FFFFFF` only. Unread is a 4px solid black side bar plus bold headline and bold time; read has no bar. Borders are 2px, images become hatched areas, and the accent token maps to black, so nothing depends on colour. `transition` and `animation` are zero in this mode.

### Visual reference and QA

Components are compared with the PNGs in `design/png/`. Each snapshot page is reviewed by the visual-qa skill in light, dark and e-ink at phone and desktop width, and each difference is fixed or recorded in `design/README.md`.

## Complexity Tracking

No constitution violations to justify.
