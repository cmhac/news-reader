# Research: item menu and public newsletter sharing

## R1. Where the public copy is cleaned

- **Decision**: in Postgres, inside the security-definer function `shared_newsletter(token)`, with a helper `public.clean_shared_newsletter(html, addresses)` built from regular expressions.
- **Rationale**: Chris chose a live view (clarify Q5 B), so cleaning happens on every visit. The reader's original mail must never reach a visitor's browser, so the cleaning cannot run in the page. The app's only server code reachable by the web app is the database (no API server; Vercel serves static files; no Supabase Edge Functions are deployed). SQL keeps the whole feature inside one migration with pgTAP tests and the existing dev deploy.
- **Alternatives**: Vercel function (new runtime, needs the service key as a Vercel secret, new deploy surface); Supabase Edge Function (deploy step and token permissions not set up); cleaning in the browser (leaks the original to every visitor); a stored cleaned copy (rejected by Q5).
- **Limits**: regular expressions do not parse HTML. The rules are conservative (remove whole anchors, cut at a tag boundary) and the browser still sanitises the result (DOMPurify, sandboxed frame, CSP), so a miss shows an extra link, never runs anything.

## R2. Cleaning rules (FR-021 to FR-023, Q1 C)

1. Anchors whose `href` holds one of the reader's addresses (plain or `%40`-encoded) are removed with their content.
2. Anchors whose `href` or visible text marks a personal link are removed with their content: unsubscribe, opt-out, manage subscription/preferences/email, email preferences/settings, update profile, view in browser / web version / view online, forward to a friend, refer a friend.
3. Footer (Q1 C): the first unsubscribe or manage link found in the last 60% of the HTML marks the footer. Everything from the start of the enclosing table row (`<tr>`) after the 40% mark, or failing that the nearest `<table>`, `<div>`, `<td>` or `<p>` that opens before it, to the end is removed. The browser closes the open tags.
4. Images 0 to 2 px in width or height (attribute or style) or hidden by `display:none` are removed (tracking pixels). The client's sanitiser removes them too.
5. Every remaining occurrence of the reader's sign-in address and Gmail address (case-insensitive, plain and `%40`-encoded) is replaced with "a reader".

## R3. Tokens

- **Decision**: 64 lowercase hex characters from two `gen_random_uuid()` values with dashes removed (244 random bits), generated in SQL; unique column.
- **Rationale**: no extension needed (`gen_random_uuid` is core), well over 128 bits (FR-016), URL-safe. The public function rejects anything that is not `^[0-9a-f]{64}$` before reading.

## R4. Turning a link off

- **Decision**: delete the row. A new share inserts a new row and token (FR-018). Deleting the item (reject, Gmail disconnect, account deletion) cascades.

## R5. The link's address in the shells

- **Decision**: `${origin}/shared/${token}` on the web; in the phone and desktop shells, the web app's address, a constant `WEB_APP_URL` (`https://news-reader-dev.vercel.app`, the dev site in `supabase/config.jsonc`), since dev is the only environment. Prod work replaces it.
- **Alternatives**: a new build variable (needs Vercel and device-build settings Chris would set by hand).

## R6. Telling search engines and referrers no (FR-025)

- **Decision**: `vercel.json` header rule for `/shared/(.*)`: `X-Robots-Tag: noindex, noarchive` and `Referrer-Policy: no-referrer`; the page also adds `<meta name="robots" content="noindex,noarchive">` and `<meta name="referrer" content="no-referrer">` while mounted (shells and dev server), and the frame's links open in a new tab with `rel="noreferrer"`.

## R7. The menu component

- **Decision**: a new `ActionMenu` in `@news-reader/ui`: a ⋯ icon button (`aria-haspopup="menu"`, `aria-expanded`) and an anchored `role="menu"` list of `menuitem` buttons with icons; focus moves to the first item, arrows and Tab move, Escape or a press outside closes and returns focus. It follows `ImagesButton`'s close rules (press outside, Escape, window blur). `LetterFrame` replaces `onMarkUnread`/`onShare` with a `more` prop. The feed keeps its bottom-panel `ItemMenu` and gains entries.

## R8. Removing a stopped sender's items from the feed

- **Decision**: `useFeed().dropSender(senderId)` removes that sender's entries (list and pinned) locally after the reject succeeds, then counts refresh on the next check. No skeleton flash.
