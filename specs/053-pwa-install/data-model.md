# Data model: Make the web app installable as a PWA

No database change.

## App description (manifest.webmanifest)

| Field | Value |
|-------|-------|
| id | `/` |
| name | News reader |
| short_name | News |
| description | The landing page description |
| start_url | `/` |
| scope | `/` |
| display | `standalone` |
| background_color, theme_color | `#000000` |
| icons | 192 any, 512 any, 512 maskable (PNG) |

## Local copy (Cache Storage)

- Cache name `nr-shell-<version>`; `<version>` is a hash of the build's file list.
- Entries: `/` (the app page) and every built file under `/assets/`, plus icons and the manifest.
- Lifecycle: created on install; every other `nr-shell-*` cache is deleted on activate. Never holds a response from another origin.

## Sign-in code

- 6 digits, from the sign-in email (`{{ .Token }}`), valid as long as the link (1 hour), only the newest valid.
- Input normalization: remove whitespace; valid when `/^\d{6}$/`.
- Sign-in block state adds: `code` (string), `codeInvalid` (bool, format), `codeFailure` (notice from the server), `verifying` (bool).
- Transitions: sent → (type) → verifying → signed in (feed) | sent with codeFailure. "Send again" clears code and codeFailure. "Use a different email" returns to the form.
