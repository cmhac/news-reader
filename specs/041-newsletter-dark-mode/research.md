# Research: Dark mode for newsletters

## R1. Library or our own rewrite

- **Decision**: our own rewrite at clean time (Chris, Dec 11 decision card).
- **Rationale**: the spike (https://claude.ai/artifact/6zVP9ESohuNwgg5Mq4Lvd3) recorded the 8 approved dev newsletters three ways. Dark Reader and our rewrite looked nearly the same. Our rewrite keeps the frame script-free (its sandbox allows no scripts today, `LETTER_SANDBOX` in `Letter.tsx`), needs no CSP change, adds no dependency, gives the same result in every shell, and is plain functions that unit tests can cover.
- **Alternatives**: Dark Reader 4.9.135 (MIT, npm; about 40 KB gzipped once minified, measured with esbuild), which must run as a script inside the letter, so `allow-scripts` and a script CSP exception in every letter. Rejected.

## R2. Color space and mapping

- **Decision**: convert sRGB to OKLab and map lightness by role, keeping hue.
  - Background: chroma above 0.1 (buttons, badges) keeps its color at lightness at most 0.5, chroma scaled with the lightness drop; otherwise lightness above 0.6 maps to `(1 − L) × 0.75` with chroma × 0.6 (white → `#000`); lightness up to 0.6 is capped at 0.32 with chroma × 0.8.
  - Text: lightness under 0.6 maps to `0.98 − L × 0.35`; otherwise at least 0.72. Hue kept.
  - Lines (borders, outlines, column rules): lightness above 0.6 maps to `0.18 + (1 − L) × 0.5`, else `0.3 + (0.6 − L) × 0.4`; chroma × 0.6.
- **Rationale**: OKLab lightness is perceptually even, so one rule works across hues; these are the rules recorded in the spike and mockups. OKLab lightness 0.72 is about 7:1 against black, above the 4.5:1 floor; tests check contrast with the WCAG formula rather than trusting the mapping.
- **Alternatives**: HSL lightness inversion (uneven across hues: yellow and blue at the same HSL lightness differ greatly), plain RGB inversion (flips hues). Rejected.

## R3. Where colors live in a newsletter

- **Decision**: rewrite (1) `style` attributes, (2) `<style>` element text including `@media` blocks, (3) attributes `bgcolor`, `color` (font), `text`, `link`, `vlink`, `alink`, `bordercolor`. Properties by role: background = `background`, `background-color`; text = `color`, `text-decoration-color`, `caret-color`, `fill`, `stroke` inside styles; lines = `border*` (shorthands and `-color`), `outline*`, `column-rule*`.
- **Rationale**: newsletter builders (Substack, Mailchimp, beehiiv, table news layouts) use inline styles plus a head `<style>` and legacy table attributes; the spike's 8 letters were covered by these. Declarations are rewritten with a tolerant `property: value` scan, replacing only color tokens, so `!important`, other values and selectors stay as they were.
- **Alternatives**: a full CSS parser (heavier, a new dependency, and email CSS is often malformed). Rejected.
- **Sender dark styles** (clarify Q4): a sender's own `@media (prefers-color-scheme: dark)` block would still match inside our dark frame and override our rewrite (for example re-painting the page `#1c1c1e`). The media query is renamed so it never matches, and its rules are rewritten like any other block, so our rewrite always wins.

## R4. Color syntax

- **Decision**: parse hex (3, 4, 6, 8 digits), `rgb()`/`rgba()` (comma or space syntax, alpha as number or percent), `hsl()`/`hsla()`, the 148 CSS named colors, and `transparent`. Unknown forms (for example `color-mix()`, `currentColor`) are left as written. In `var(--name, fallback)` the variable name is kept and the fallback color is rewritten, because email clients show the fallback (found in visual QA: `var(--text, #111)` stayed near-black on black). Output is `#rrggbb`, or `rgba()` when alpha is below 1.
- **Rationale**: FR-007; email clients support little beyond these forms.

## R5. Pictures

- **Decision**: in dark mode, the frame CSS adds `img, svg { filter: brightness(.9) }` (clarify Q1). E-ink keeps its existing `grayscale(1)`; light has no filter.
- **Rationale**: a filter in our frame stylesheet needs no script and applies to remote and inline pictures alike.

## R6. Re-render on mode change

- **Decision**: `useFrameMode()` returns `frameMode(document.documentElement)` and subscribes to a `MutationObserver` on the root's `data-mode` attribute and to `matchMedia('(prefers-color-scheme: dark)')` change events; `Letter` adds the mode to the `useMemo` dependencies of `prepareNewsletter`. The image state lives in `Letter` state, so it survives.
- **Rationale**: today `Letter` reads the mode once per render of the memo, so a letter open during a mode switch stays in the old mode (FR-011). `setMode` in `packages/ui/src/tokens/mode.ts` only sets the attribute, so observing it needs no change to `packages/ui`.

## R7. Fixtures

- **Decision**: four synthetic letters under `apps/client/src/feed/fixtures/newsletters/`, written for the tests in the shape of each builder (Substack-style div layout with head `<style>`, Mailchimp-style nested tables with `bgcolor` and a `@media` block, beehiiv-style cards with rgba and hsl colors, Axios-style tables with a dark header and borders). Sample text only.
- **Rationale**: FR-015 and constitution VIII; real mail is never committed. The spike's real letters stay out of the repo.
