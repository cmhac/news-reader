# Contract: directory search and profile

Added to `Directory` (`apps/client/src/data/bluesky.ts`) and `AdminApi` (`apps/client/src/data/adminApi.ts`); the demo admin implements the same.

```ts
search(query: string, cursor?: string | null): Promise<SearchPage>;
profile(did: string): Promise<AccountProfile>;
```

- `search` trims the query; an empty query throws `DirectoryError('empty')`. Network failure or a non-OK answer throws `DirectoryError('unreachable')`. Counts failing does not throw (followers null).
- `profile` throws `DirectoryError('not_found')` when Bluesky answers 400 for the account, `unreachable` on network failure; the feed failing gives `recent: null`.
- Pure helpers, exported for tests: `verificationOf(profile)`, `looksLikeHandle(input)` (`'handle' | 'maybe' | 'name'`), `postOf(feedItem)`.
- Requests go only to `https://public.api.bsky.app/xrpc/` (`app.bsky.actor.searchActors`, `app.bsky.actor.getProfiles`, `app.bsky.actor.getProfile`, `app.bsky.feed.getAuthorFeed`).

## Screen contract (Add outlet / Add account)

- Field label "Find the outlet on Bluesky", hint "A publication’s name, a handle, @handle or bsky.app profile link.", button "Search" ("Searching…" while busy).
- Results: region "Bluesky accounts · N"; each result is a list item with buttons "Profile for @handle" and "Choose @handle" (visible text Profile, Choose); Show more when a cursor exists.
- Profile: "‹ Back to results", heading = display name, "Choose this account", "Open on Bluesky", sections "Verification" and "Recent posts".
- Verification text: "Verified by <names>", "Check no longer valid", "Trusted verifier", "Listed under <outlet>".
- No matches: "No Bluesky accounts matched “<query>”. Try a shorter name, or the outlet’s web domain."
