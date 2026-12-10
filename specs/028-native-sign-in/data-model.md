# Data model: Native sign-in

No database or contract change.

## App link (value)

- `scheme`: `io.chrishacker.newsreader`
- `path`: only `sign-in` is acted on (host part of `io.chrishacker.newsreader://sign-in`)
- `query`/`fragment`: `code` (PKCE auth code) or `error`, `error_code`, `error_description`
- Validation: other scheme, other path → ignored; `code` must be non-empty and at most 512 characters of `[A-Za-z0-9-_.]`.

## Return (client state)

| Field | Meaning |
|---|---|
| `lastHandled` | the last app link URL handled (dedupe, FR-004) |
| intent (`gmail-intent`, sessionStorage, existing) | Google was started, so save the Gmail grant after sign-in |
| `AFTER_SIGN_IN` (sessionStorage, existing) | where to go after sign-in (Settings when connecting Gmail) |
| supabase-js PKCE verifier (its own storage) | proves this device started the sign-in |

## Sign-in panel phase

`idle | google | browser | sending | sent | failed` — `browser` is new: waiting for Google in the browser; leaves on return (signed in or message) or Cancel (→ `idle` with message).

## Outcomes added

- `wrong-device`: code exchange failed because this device has no verifier → "Open the link on the device where you asked for it."
