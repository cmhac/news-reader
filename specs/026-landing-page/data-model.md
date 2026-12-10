# Data model: Landing page and sign-in

No stored data changes. The feature uses the existing reader session and this client-side state.

## Sign-in block state (`useSignIn`, rendered by `SignInPanel`)

| Field | Type | Meaning |
| --- | --- | --- |
| `phase` | `idle` \| `google` \| `sending` \| `sent` \| `failed` | What the block shows |
| `email` | string | Field value; kept after a failure |
| `invalid` | boolean | The address failed the format check; no request sent |
| `sentTo` | string \| null | The address the last link went to |
| `sends` | number | Links sent to `sentTo`; 2 or more shows "A new link was sent" |
| `message` | `{ title, body }` \| null | Return error (old link, cancelled at Google) or failure reason |

Transitions: `idle` → (Google) `google` → leaves the page, or back to `idle` with a message on error. `idle` → (send, valid) `sending` → `sent` or `failed`. `sent` → (Send again) `sending` → `sent` with `sends + 1`. `sent` → (Use a different email) `idle` with empty field, focus on it. `failed` → (send) `sending`.

## Page routing

| Reader | `/` | `/sign-in` | `/privacy` |
| --- | --- | --- | --- |
| Checking session | ground only | ground only | policy |
| Signed out | landing | sign-in | policy |
| Signed in | → `/feed` | → saved target or `/feed` | policy |
| Demo backend | landing | sign-in | policy |
| Config missing | landing with config error in place of the block | config error | policy |
