# Data model (client only, nothing stored)

## Verification

- `status`: `valid` | `invalid` | `none` (Bluesky's `verifiedStatus`; anything else is `none`)
- `trusted`: boolean (Bluesky's `trustedVerifierStatus` is `valid`)
- `by`: list of `{ name, handle, valid, at }`, one per verification Bluesky reports; `name` falls back to the issuer's handle

## AccountResult (one search hit)

- `did`, `handle` (normalized), `displayName` | null, `avatar` | null, `bio` | null
- `verification`: Verification
- `followers`: number | null (null when counts could not be read)

## SearchPage

- `accounts`: AccountResult[] (Bluesky's order, at most 25)
- `cursor`: string | null (null when there is no next page)

## AccountProfile

- Everything in AccountResult, plus `banner` | null, `following` | null, `posts` | null, `joinedAt` | null
- `recent`: ProfilePost[] | null (null when the posts could not be read)

## ProfilePost

- `text`, `at` (ISO), `repost` (boolean), `likes`, `reposts`
- `card`: `{ title, url, host }` | null (a link card, by the same rules as the activity count)

## Screen state in Add outlet

`query` text, `results` (accounts, cursor, query searched) | null, `viewing` (AccountProfile being shown) | null, and today's `found` (chosen account). Each new search clears `found` and `viewing`; Back to results returns to `results` unchanged. A search counter drops answers from older searches.
