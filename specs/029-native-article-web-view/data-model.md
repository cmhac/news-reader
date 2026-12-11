# Data model: native article web view

No database, contract or stored data changes. Everything below lives in memory for as long as an article is open.

## ArticleState (native → client)

| Field | Type | Meaning |
| ----- | ---- | ------- |
| `url` | string | Address now showing (after redirects). Empty before the first navigation commits. |
| `loading` | boolean | A navigation is in progress. |
| `canGoBack` | boolean | The web view's own history can go back. |
| `canGoForward` | boolean | The web view's own history can go forward. |
| `failed` | boolean | The last main-frame load failed (offline, DNS, TLS, HTTP error page is NOT a failure). |

Derived in the client: `host` (URL host without `www.` kept as is, shown as given), `secure` (`https:`).

## FrameRect (client → native)

`{ x, y, width, height }` in CSS pixels relative to the app's web view viewport, from `getBoundingClientRect()` of the frame's slot, plus `visible: boolean`.

## Open target (client rule)

| Platform | Item URL | Result |
| -------- | -------- | ------ |
| web | any | `tab` (new browser tab) |
| android / ios / desktop | https | `frame` |
| android / ios / desktop | http or other | `system` (system browser or handler) |
| any | missing or unparseable | `none` (notice: "This link cannot be opened.") |

## Lifecycle

`closed → open(url, rect) → loading ⇄ loaded | failed → (reload | back | forward | navigate) → … → close()`. Opening another item while open replaces the page and starts a fresh history (close + open).
