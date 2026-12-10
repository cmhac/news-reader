# Research: Pre-paint display mode ground

## R1. Where the pre-paint rule lives

- **Decision**: Inline classic `<script>` in `<head>` of `apps/client/index.html`, before the `<style>`.
- **Rationale**: Module scripts are deferred, so only an inline classic script runs before first paint. Vite leaves inline classic scripts in place.
- **Alternatives considered**: A Vite plugin that injects `effectiveMode.toString()`. It shares code but adds build machinery and depends on how functions are minified; a drift test gives the same guarantee (FR-008) more simply. A blocking external script adds a request (SC-003).

## R2. How the ground follows the mode

- **Decision**: Set only `data-mode` on `<html>` (as `applyMode` does). Inline CSS adds `html[data-mode='light'|'dark'|'eink']` backgrounds after the existing `prefers-color-scheme` rule, so the attribute wins and the media query still covers "no mode" and scripts off.
- **Rationale**: One source of state, identical to the app's; no style to undo when the app starts (FR-007).
- **Alternatives considered**: Setting `style.background` from the script. That leaves an inline style the app never clears, so a later mode change in Settings would be hidden under it.

## R3. Same rules as the app

- **Decision**: Accept `?mode=` only for `light`, `dark` and `eink` (as `readMode`). Accept a stored `nr.mode` only for `light`, `dark` and `eink`; "system" and anything else mean no mode (as `effectiveMode` with `cachedTheme`). Wrap all of it in `try`/`catch` (refused storage, old browsers without URLSearchParams).
- **Rationale**: FR-001, FR-004, FR-005.

## R4. Verifying before the app runs

- **Decision**: In Playwright, abort the request for the app's entry module (`/src/main.tsx` in dev), seed `nr.mode` with `addInitScript`, then read `data-mode` and the computed `html` background.
- **Rationale**: That is exactly the state a reader sees before the app starts (SC-001).

## R5. Content-Security-Policy check (T001)

- **Result**: `apps/client/vercel.json` sets only the framework, output directory and the SPA rewrite; no headers, so no CSP blocks the inline script. If a CSP is added later it must allow this script (hash or nonce).
