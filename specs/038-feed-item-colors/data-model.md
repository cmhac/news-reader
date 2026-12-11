# Data model: Feed item colors and logos (spec 038)

## source_accounts (existing table, changed)

| Column | Type | Rules |
| --- | --- | --- |
| `avatar_url` (new) | text, nullable | `https://` only, at most 2,048 characters (`public.http_url`-style check); null when the account has no Bluesky picture or none has been seen yet |

Written only by the news worker (service role). State: unknown (null, never seen) → set (address) → changed (new address) or removed (null) as the outlet changes its picture; each move happens on a run that sees one of the account's own posts.

Contract: `packages/contracts/schemas/source-account.schema.json` gains `avatar_url: string | null` (format uri, pattern `^https://`, maxLength 2048); minor `x-version` bump.

## source_logos() (new function)

Returns `(source_id uuid, avatar_url text)`: for each active source, the `avatar_url` of its oldest active account (by `created_at`, then `id`) that has one. Security definer, stable, `search_path = ''`, execute granted to `authenticated` only.

## feed_items (existing view, changed)

Adds `source_avatar_url text` (null for newsletters and Bluesky posts, and for outlets with no picture). Contract: `feed-entry.schema.json` gains `source_avatar_url: string | null`; minor `x-version` bump.

## feed_unread_counts() (existing function, changed)

Return type adds `avatar_url text` (outlets only; null otherwise). Replaced with drop + create, grants restored.

## Client view models (no storage)

- `FeedItemModel` gains `logo?: { src?: string; name: string }`; the kind sets the color; `read` sets grayscale.
- `SourceCount` gains `avatar: string | null`.
- Type color per kind: `article` → news, `newsletter` → newsletter, `bluesky` → bluesky.
