# Research: Native sign-in

Sources checked Dec 10, 2026: Supabase "Native mobile deep linking" guide (https://supabase.com/docs/guides/auth/native-mobile-deep-linking), Electron "Deep links" tutorial (https://www.electronjs.org/docs/latest/tutorial/launch-app-from-url-in-another-app), Capacitor deep links guide (https://capacitorjs.com/docs/guides/deep-links), npm registry for plugin versions.

## R1. App link kind: custom scheme

- **Decision**: `io.chrishacker.newsreader://sign-in` (reverse-domain custom scheme from the app id).
- **Rationale**: Supabase's guide uses `[scheme]://[host]` return URLs and wildcard allow-list entries such as `com.supabase://**` for native apps; schemes should be unique, hence reverse-domain. No domain files or signing certificates (device builds have none yet).
- **Alternatives**: Universal links / App Links (need AASA/assetlinks hosting and signing fingerprints; out of scope by spec).

## R2. Flow in shells: PKCE

- **Decision**: In shells, `createClient(..., { auth: { flowType: 'pkce', detectSessionInUrl: false } })`; the app calls `exchangeCodeForSession(code)` itself when a return arrives. Browsers keep the default implicit flow and `detectSessionInUrl`.
- **Rationale**: The return link carries only a one-time code; the verifier stays in the app's storage, so another app catching the link gets nothing usable (FR-013) and a link opened on another device fails cleanly (clarify Q1 → FR-019: supabase-js reports a missing code verifier). Handling the exchange ourselves works for both a live link (phones) and a page load (desktop) and lets us dedupe (FR-004).
- **Alternatives**: Implicit tokens in the link (rejected in clarify Q1).

## R3. Phones: receiving the link

- **Decision**: `@capacitor/app` 9.0.2: `App.addListener('appUrlOpen')` for warm starts and `App.getLaunchUrl()` for cold starts; Android `<intent-filter>` with VIEW/DEFAULT/BROWSABLE and `<data android:scheme="io.chrishacker.newsreader" />` on the existing `singleTask` MainActivity; iOS `CFBundleURLTypes` in Info.plist (027's App.swift already forwards `.onOpenURL` to Capacitor).
- **Rationale**: Official plugins at the Capacitor 9 line; the iOS forwarding already exists.

## R4. Phones: opening Google

- **Decision**: `@capacitor/browser` 9.0.2 `Browser.open({ url })` (SFSafariViewController on iOS, Chrome Custom Tabs on Android, clarify Q2), `Browser.close()` on return, `browserFinished` = reader closed it → cancel. `signInWithOAuth`/`linkIdentity` with `skipBrowserRedirect: true` give the URL to open.
- **Rationale**: Google permits these secure browsers and blocks embedded web views (project research Dec 7). Uses the existing Supabase Google web client, so `provider_refresh_token` and the Gmail grant keep working with no new client IDs (SC-006).
- **Alternatives**: Native Google SDK with platform client IDs (no Gmail refresh token to Supabase; out of scope). ASWebAuthenticationSession plugin (community, not needed today).

## R5. Desktop: registering and receiving the link

- **Decision**: `app.requestSingleInstanceLock()` (quit if not acquired); `app.setAsDefaultProtocolClient(SCHEME)` (with `process.execPath` and the script path when `process.defaultApp`); links arrive as the last matching argv entry on cold start and in `second-instance` (Windows, Linux), and via `open-url` on macOS, registered before `ready`. The main process converts `io.chrishacker.newsreader://sign-in?x#y` to `app://news-reader/sign-in?x#y` and loads it in the window (or as the first URL), then focuses the window. Google opens with `window.open` → the existing window-open handler → `shell.openExternal`.
- **Rationale**: Electron's documented pattern. Per the tutorial, macOS and Linux handlers only work in packaged apps; the CI smoke test therefore drives cold start and second instance through argv, and device builds add the packaged registration (Info.plist / .desktop MimeType).
- **Alternatives**: Preload + IPC to the renderer (more surface; a page load does the same with the code in the address).

## R6. Waiting state

- **Decision**: New panel phase `browser`: a status notice "Continue in your browser. Come back here when Google is done." with a Cancel text button; Google button shows busy. Cancel or `browserFinished` sets the message "Sign-in did not complete. Try again." (the web app's generic not-completed text).

## R7. Connect Gmail from Settings in a shell

- **Decision**: Same round trip; before leaving, `AFTER_SIGN_IN` is set to the current path so the return lands back on Settings with the "Gmail connected" message.

## R8. Allow-list

- **Decision**: Add `io.chrishacker.newsreader://sign-in` to `remotes.dev.auth.additional_redirect_urls` (and to the local `auth.additional_redirect_urls`). Exact URL, not a wildcard, to keep the allow-list tight; supabase-js appends `?code=` itself.
