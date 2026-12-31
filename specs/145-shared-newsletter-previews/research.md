# Research: Link previews for shared newsletter links

## R1. Where the preview tags are made
**Decision**: a Vercel serverless function on `/shared/:token` that rewrites the app's own `index.html`.
**Rationale**: the host is Vercel with a plain Vite build (no server code today). A function is the smallest piece that can put per-link text in the first response. The page code and its sign-in-free read path stay as they are, so a failed function is invisible to visitors.
**Alternatives**: Routing Middleware (same effect, more moving parts for a static site); pre-rendering at share time (would store a copy and go stale when a link is turned off); a separate preview host (a second place to deploy and secure).

## R2. How the function reads the newsletter
**Decision**: a new anonymous-executable database function `shared_newsletter_preview(p_token)` returning sender name, subject and an image address only, called over Supabase's REST interface with the public key.
**Rationale**: the existing `shared_newsletter` returns the whole cleaned body; the function needs three short fields and should not fetch or hold more. Reusing the same cleaning function keeps the preview identical to the page (spec FR-004).
**Alternatives**: calling `shared_newsletter` and trimming (moves a large body for nothing); a service key in the function (a secret with more power than needed, rejected by principle IX).

## R3. The picture
**Decision**: the letter's featured picture at position 1, only when it is a remote address (not a private copy), and only when running it through the same cleaning leaves it unchanged. Otherwise no picture.
**Rationale**: a private copy would need a public address, widening what is shared. Remote featured pictures are already in the cleaned page a visitor can open. Cleaning protects against addresses that carry the reader's email.
**Alternatives**: public copy (rejected, spec assumption); signed URL (links the preview to a private object, expires, tracked).

## R4. Failure and caching
**Decision**: any error (database unreachable, bad response, missing page file) returns the plain `index.html`; responses are sent uncached.
**Rationale**: spec FR-003 and the edge cases; uncached so turning a link off takes effect at once.

## R5. Escaping and length
**Decision**: escape `& < > " '` in every inserted value; shorten the title to 70 characters and the description to 160, cutting at a word and adding an ellipsis; collapse whitespace; strip control characters. The existing `<title>` and description tags are replaced, not duplicated, for a live link.
**Rationale**: common card limits; stops markup injection from a subject line.

## R6. Checking it
**Decision**: unit tests for the pure module and handler with a fake fetch; pgTAP for the function; after merge, fetch the live dev link without running code and read the head, and send one real text.
**Rationale**: the Vercel function cannot be run by hand from a thread and previews are never deployed.
