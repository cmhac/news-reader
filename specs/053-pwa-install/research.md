# Research: Make the web app installable as a PWA

## R1. What makes the app installable

- **Decision**: A static `manifest.webmanifest` with `id`, `name`, `short_name`, `description`, `start_url: "/"`, `scope: "/"`, `display: "standalone"`, `background_color`, `theme_color`, and PNG icons 192 and 512 (`any`) plus a 512 `maskable`; `apple-touch-icon` 180 in `<head>`.
- **Rationale**: Chrome needs a manifest with name and icons for its menu install; since Chrome 108 (Android) and 112 (desktop) a service worker fetch handler is no longer required for menu install, only for the automatic install prompt ([Chrome blog, "Revisiting Chrome's installability criteria"](https://developer.chrome.com/blog/update-install-criteria)). We ship a worker anyway for offline launch (FR-016). 192 and 512 icons are the long-standing sizes ([web.dev install criteria](https://web.dev/install-criteria)). iPhone reads the manifest's display mode and uses `apple-touch-icon` for the home screen.
- **Alternatives**: vite-plugin-pwa (Workbox). Rejected: a large dependency and generated code for a worker of about 80 lines; harder to keep the "never touch other origins" rule obvious and tested.

## R2. Window colors without a white flash

- **Decision**: Manifest `background_color` and `theme_color` `#000000` (splash and Android task color). In `<head>`, two `theme-color` metas with `media="(prefers-color-scheme: light|dark)"` (`#f1f2ee` / `#000000`); when a mode is chosen (`applyDisplayMode`), one meta without media is set to that mode's ground (`#f1f2ee`, `#000000`, e-ink `#ffffff`). That meta is set by `applyDisplayMode`, which `main.tsx` runs before the first render; the prepaint script stays limited to `data-mode` (its test pins it), so before the script bundle loads the device-scheme metas apply.
- **Rationale**: The manifest has one color; black is the only choice that cannot flash white in dark mode (FR-004). The page's own ground is already painted before first render (spec 026/030 prepaint), and the meta keeps the status bar on the mode.
- **Alternatives**: Light splash. Rejected: a pale flash before a true-black app.

## R3. Address range and links

- **Decision**: `scope: "/"` on the app's own origin. Article links keep spec 033's web path: `window.open(url, '_blank', 'noopener,noreferrer')`, called synchronously in the click.
- **Rationale**: Publisher addresses are always another origin, so they are out of scope. In an installed Chrome app on Android, out-of-scope pages show in a Custom Tab with a URL bar ([W3C manifest discussion](https://lists.w3.org/Archives/Public/public-webapps-github/2024Sep/0127.html)); desktop opens a normal browser tab. On iPhone, links leaving a Home Screen app open in an in-app Safari view or Safari, decided by iOS. Newsletters are in-scope app routes and stay in the window. No change to `openLink` is needed; a test pins the standalone behavior.
- **Alternatives**: Navigating the window to the article. Rejected: on iPhone the story would replace the app and the reader would lose their place.

## R4. Sign-in in an installed iPhone app

- **Decision**: The sign-in email carries `{{ .Token }}` (6 digits) beside the link; the sign-in block takes the code and calls `supabase.auth.verifyOtp({ email, token, type: 'email' })`.
- **Rationale**: Home Screen web apps on iPhone have cookies and storage separate from Safari, and email links open in Safari ([WebKit bug 181849](https://bugs.webkit.org/show_bug.cgi?id=181849); Apple WWDC23 "What's new in web apps"). Supabase sends a code when the "Magic link" and "Confirm signup" templates include `{{ .Token }}`; `verifyOtp` with `type: 'email'` signs in ([Supabase passwordless docs](https://supabase.com/docs/guides/auth/auth-email-passwordless)). Dev has email confirmations on (`mailer_autoconfirm: false`), so new readers get the confirmation template: both templates carry the code.
- **Alternatives**: Passkeys (bigger change); passing the session in the link (fragile, leaks tokens).

## R5. Email templates as code

- **Decision**: `supabase/templates/magic_link.html` and `confirmation.html`; `remotes.dev.auth.email` in `supabase/config.jsonc` declares `otp_length: 6` and `template.magic_link` / `template.confirmation` (`subject`, `content_path`). `tooling/src/deploy/auth.ts` maps them to `mailer_otp_length`, `mailer_subjects_*` and `mailer_templates_*_content` and patches only what differs, as for the other auth keys.
- **Rationale**: Today's dev templates were set by hand (read via the Management API on Dec 12: magic link and confirmation with links only, OTP length 8). FR-009 wants them in the repository. The deploy workflow runs on every merge to main.
- **Alternatives**: Setting them by hand again. Rejected by FR-009.

## R6. Service worker and updates

- **Decision**: `src/pwa/sw.ts` (no imports) is built by a small Vite plugin into `dist/sw.js` (no hash), with the build's file list and a version hash replacing a placeholder. Install: precache `/` and the built files, `skipWaiting()`. Activate: delete other caches of ours, `clients.claim()`. Fetch: ignore non-GET and every other origin (no `respondWith`); navigations network first, falling back to the cached `/`; `/assets/*` cache first; anything else of ours passes through.
- **Rationale**: A new deploy changes `sw.js` bytes, so the browser installs the new worker on the next navigation and old caches go. Navigations never come from the cache while online, so the new release shows on the first online launch (FR-015). Supabase, Google and publishers are other origins and are never touched (FR-014). Vercel serves `sw.js` and the manifest with `Cache-Control: no-cache` (FR-017).
- **Alternatives**: Stale-while-revalidate for navigations (needs a reload, an "update available" prompt rejected in clarify Q3).

## R7. Not in the native shells

- **Decision**: `registerServiceWorker()` runs only when `shellKind() === 'browser'`, `import.meta.env.PROD`, and `'serviceWorker' in navigator`.
- **Rationale**: Capacitor serves the bundle from the device and Electron from `app://`; a worker there adds nothing and could serve stale files across native updates.
