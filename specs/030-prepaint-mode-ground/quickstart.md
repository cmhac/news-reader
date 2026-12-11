# Quickstart: Pre-paint display mode ground

1. `pnpm --filter client exec vitest run src/settings/prePaint.test.ts`: the inline script picks the same mode as the app for every combination of address mode, stored mode, refused storage and device scheme, and its colours equal the design system's ground tokens.
2. `PW_CHROMIUM_PATH=/opt/pw-browsers/chromium pnpm --filter client exec playwright test tests/ui/prepaint.spec.ts --trace off`: with the app bundle blocked, a stored Dark mode gives a black ground and `data-mode="dark"` on a light-scheme device; E-ink gives white; Light on a dark-scheme device gives #F1F2EE; no stored mode follows the device; `?mode=eink` beats a stored Dark.
3. By hand: `pnpm dev:web`, choose Dark in Settings, emulate a light colour scheme in devtools, reload `/feed` with "Disable cache" and a slow network. Expected: no light frame.
