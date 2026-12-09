# Research: Design system

Decisions made while planning. Visual decisions (direction, type, colour, no detail page, newsletter images) are Chris's and are in the spec's Clarifications; this file covers technical choices.

## Where the code lives

- **Decision**: new package `packages/ui` (`@news-reader/ui`), source-only (`main: src/index.ts`) like `@news-reader/contracts`.
- **Rationale**: the constitution, the plan doc and `tooling/scopes.yaml` (`frontend` already lists `packages/ui/**`) all name it; a source-only package needs no build step in the monorepo.
- **Alternatives**: put components in `apps/client` (rejected: the desktop shell and later features must reuse them, and FR-012 says `packages/ui` is the source of truth).

## Theming mechanism

- **Decision**: CSS custom properties in one generated `tokens.css`, selected by a `data-mode` attribute on `<html>`; no attribute means follow `prefers-color-scheme`. Ionic's `--ion-*` variables are set from the same tokens.
- **Rationale**: the plan doc says tokens theme Ionic through CSS custom properties; an attribute lets the reader pick e-ink independently of the device (spec edge case). The client today uses a class `eink` on the root; the ui package exposes `applyMode` and the client switches to it when it wires the package.
- **Alternatives**: separate CSS files per mode loaded on demand (rejected: flash on switch); CSS-in-JS (rejected: extra runtime and weaker e-ink control).

## Fonts

- **Decision**: `@fontsource-variable/literata` and `@fontsource-variable/schibsted-grotesk`, both 5.3.1, both OFL-1.1 (verified with `npm view`, Dec 9), imported for the latin subset only.
- **Rationale**: self-hosted, licensed for bundling, work offline on iOS, Android and Electron, which the Google Fonts CDN would not.
- **Alternatives**: Google Fonts link (rejected: network dependency, tracking); committing font files by hand (rejected: harder to update).

## Contrast and e-ink bar (SC-003)

- **Decision**: light and dark must meet WCAG AA for every text token on the ground it is used on (4.5:1 normal text, 3:1 large text and non-text UI), checked by a test that computes ratios from `tokens.ts`. E-ink uses only `#000000` and `#FFFFFF`, giving 21:1, and the test asserts that no other colour value exists in the e-ink block. The mockup's figures (ink 15.9:1, ink 2 8.0:1, meta 5.4:1, accent 7.3:1 on the light ground; accent 8.0:1 on black) are asserted as minimums.
- **Rationale**: turns the spec's "stricter high-contrast bar" into a number a test can fail on. Lines (`#C9CEC8`, 1.4:1) are decorative rules only and are exempt, and the test says so explicitly.

## Raw-value guard (FR-007, SC-004)

- **Decision**: a Vitest guard scans the package's CSS and TSX for hex colours, `rgb(`, `hsl(` and pixel font sizes or spacings outside `tokens.ts`/`tokens.css`, and fails with the file and line.
- **Rationale**: a check that fails is the only way "no hard-coded value" survives later features. A second guard fails on `#` colours in the orange, vermilion or coral hue range found in the token table (FR-018).

## Snapshot pages and gates

- **Decision**: snapshot pages are React pages inside `packages/ui`, mounted by the client under a dev-only `/__ui/:component` route. Mode comes from `?mode=light|dark|eink`; width from the Playwright project (phone 390, desktop 1280, the existing gate widths).
- **Rationale**: Snug, axe and `pnpm --filter client e2e` are wired to the dev server on port 5173 and the client's routes; reusing that is the only way the snapshot pages are covered by the existing gates without a new server. Cost: two small edits outside this feature, listed in the plan.
- **Alternatives**: a separate Vite app in `packages/ui` on another port (rejected: CLAUDE.md fixes the dev port and every gate assumes one app); Storybook (rejected: new dependency and a second runner).

## Text scaling (FR-010)

- **Decision**: all type and spacing in `rem`; Playwright specs set the root font size to 200% and assert no horizontal overflow and no clipped text (Snug) on every snapshot page.

## Web view frame scope

- **Decision**: the frame is chrome only: back to Feed, host and lock pill, refresh, in-page back and forward, mark unread, share, a content slot and the newsletter image prompt. Loading pages, sanitising newsletter HTML, link interception and persistence of "always for this sender" belong to the client feature and the contract.
- **Rationale**: the spec's out-of-scope note; the merged `newsletter_senders` table has no image-preference field, so persisting the choice needs a contract change requested through the coordinator.

## Prompt behaviour in the snapshot

- **Decision**: the image prompt is a controlled component with three states (`hidden`, `prompting`, `loaded`) driven by props, so the snapshot page and tests can show each state without any network.
