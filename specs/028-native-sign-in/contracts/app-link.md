# Contract: app link

`io.chrishacker.newsreader://sign-in[?query][#fragment]`

| Producer | Supabase auth (`/auth/v1/verify` for email links, `/auth/v1/callback` for Google), after `redirect_to`/`emailRedirectTo` = `io.chrishacker.newsreader://sign-in` |
|---|---|
| Allow-list | `supabase/config.jsonc` `remotes.dev.auth.additional_redirect_urls` |
| Android | `AndroidManifest.xml` VIEW intent filter, scheme only |
| iOS | `Info.plist` `CFBundleURLTypes` / `CFBundleURLSchemes` |
| Desktop | `app.setAsDefaultProtocolClient('io.chrishacker.newsreader')`; argv / `second-instance` / `open-url` |

Desktop conversion (`apps/desktop/src/rules.ts`): `io.chrishacker.newsreader://sign-in?q#f` → `app://news-reader/sign-in?q#f`. Anything else → ignored (window focused only).

Client handling (`apps/client/src/native/returnHandler.ts`):

| Carries | Result |
|---|---|
| `code` | `exchangeCodeForSession(code)` → signed in (intent → Gmail grant saved) |
| `code`, no verifier on this device | message "Open the link on the device where you asked for it." |
| `error_code=otp_expired` | "That link is no longer valid. Ask for a new one below." |
| `error=access_denied` | "Gmail permission was declined. Gmail was not connected." |
| other `error` | "Sign-in did not complete. Try again." |
| nothing / other path | ignored |
