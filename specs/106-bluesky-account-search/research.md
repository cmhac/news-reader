# Research: Bluesky account search

All facts checked against the live public directory on Dec 18 2026.

## Name search

- Decision: `app.bsky.actor.searchActors?q=<text>&limit=25[&cursor=]` on `https://public.api.bsky.app`.
- Rationale: works without a key from the browser; returns handle, did, displayName, avatar, description, verification and a `cursor` for the next page. For "Washington Post", "Los Angeles Times", "Chicago Tribune", "Miami Herald", "Tampa Bay Times", "Boston Globe", "Wall Street Journal" and "New York Times" the outlet's own account came first.
- Alternatives: `searchActorsTypeahead` (no cursor, fewer results; rejected), searching on each keystroke (more requests, results jump while typing; rejected for an explicit Search button, as today).

## Follower counts

- Decision: one `app.bsky.actor.getProfiles` call per page with all result dids (the endpoint takes up to 25 actors).
- Rationale: search results carry no counts; Chris chose counts in the list. If that call fails the list still shows, without counts.

## Verification

- Decision: read the `verification` object as Bluesky returns it: `verifiedStatus` (`valid`, `invalid`, `none`), `trustedVerifierStatus`, and `verifications[]` with `issuerDisplayName`, `issuerHandle`, `isValid`, `createdAt`. "Verified by" lists the issuers whose entry is valid. Missing object = none.
- Rationale: the app never judges verification itself (FR-004). Example: `theathletic.com` has `verifiedStatus: invalid` and `trustedVerifierStatus: valid`; `postopinions.bsky.social` is verified by The Washington Post.

## Profile

- Decision: `getProfile` (banner, counts, createdAt, description, verification) plus `getAuthorFeed?filter=posts_no_replies&limit=20`. Reposts are marked; link cards use the existing `cardOf` rules. The feed failing leaves the rest of the profile with a note.

## Handle or name

- Decision: input from `normalize()` that came from a bsky.app link or started with `@` is a handle. A single word with a dot and no spaces is tried as a handle and, if Bluesky has no such handle, searched as a name. Anything else is a name search.
- Rationale: keeps today's fast path (Story 4) and lets "nytimes.com" find the account either way.

## Opening on Bluesky

- Decision: `openLink('https://bsky.app/profile/<handle>')`, the app's shared link opener (new tab on the web, browser view in phone shells, default browser on desktop).
