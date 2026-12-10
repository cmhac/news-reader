# Data model: Sources and settings

## New tables

### `public.admins` (schema `admin.schema.json`)

| Column | Type | Rules |
| --- | --- | --- |
| `user_id` | uuid, primary key | references `auth.users (id)` on delete cascade |
| `created_at` | timestamptz | default `now()` |

RLS on, no policy and no grant for `anon` or `authenticated`. Rows are added by hand (SQL editor). Read only through `is_admin()`.

### `public.reader_hidden_sources` (schema `reader-hidden-source.schema.json`)

| Column | Type | Rules |
| --- | --- | --- |
| `owner_id` | uuid | references `auth.users (id)` on delete cascade |
| `source_id` | uuid | references `public.sources (id)` on delete cascade |
| `created_at` | timestamptz | default `now()` |

Primary key `(owner_id, source_id)`. Granted `select, insert, delete` to `authenticated`; policies `owner_id = auth.uid()` for each. A row means "this reader hid this outlet"; no row means shown.

## Changed

### `public.feed_items` view (schema `feed-entry.schema.json`)

Adds `hidden boolean not null`: true when the caller has a `reader_hidden_sources` row for the entry's `source_id`. Always false for newsletters and Bluesky posts. Required in the schema (major contract version).

### `public.feed_unread_counts()`

Returns one more column, `hidden boolean`, true for an outlet the caller hid. Counts still include the outlet's items (so its Sources row can say what is there), but the feed header's total excludes hidden rows (client sums only rows with `hidden = false`).

### `public.mark_all_read(p_up_to, p_source_id, p_sender_id)`

With no filter, skips entries where `hidden`. With an outlet filter, behaves as before.

## Existing, used as is

- `public.reader_settings (owner_id, theme, updated_at)`: theme is `system | light | dark | eink`; the client upserts its own row.
- `public.sources`: the outlet. Admin functions insert new outlets (`slug` made from the name: lower case, runs of other characters become `-`, trimmed to 100; on a clash `-2`, `-3`… is added; `name`, `homepage_url`, `domain`, `paywalled`, `active = true`); never update or delete.
- `public.source_accounts`: admin functions write only `source_id`, `did`, `handle`, `active`, `evidence`, `checked_at`, `handle_mismatch_since` (the CLI's `OWNED` columns). Reading health stays the ingest's.

## Admin functions (all `security definer`, `search_path = ''`, call `is_admin()` first, raise `42501` otherwise)

| Function | Does | Errors |
| --- | --- | --- |
| `is_admin() returns boolean` | Whether the caller is in `admins` (granted to `authenticated`) | none |
| `admin_accounts()` | Every account with its outlet and health, plus the outlet's item count | `42501` |
| `admin_add_account(p_source_id uuid, p_new_source jsonb, p_did text, p_handle text, p_evidence text) returns uuid` | Inserts the account under an existing outlet, or creates the outlet (`name`, `domain`, `homepage_url`, `paywalled`) and the account in one transaction. Rejects `domain_handle` evidence when the handle is not on the outlet's domain, and a `did` already listed (`23505`, message names the outlet) | `42501`, `22023`, `23505` |
| `admin_set_account_active(p_id uuid, p_active boolean)` | Pause or resume | `42501`, `P0002` unknown id |
| `admin_remove_account(p_id uuid)` | Deletes the account; items stay (`item_posts.account_id` is set null by the existing FK) | `42501`, `P0002` |
| `admin_update_account_handle(p_id uuid, p_handle text, p_evidence text)` | Stores the handle and proof, sets `checked_at = now()`, clears `handle_mismatch_since`. Same domain re-check as add | `42501`, `22023`, `P0002` |

## State transitions (account)

```
(none) --add--> active
active --pause--> paused --resume--> active
active|paused --remove--> (gone; items stay)
handle changed (set by ingest) --Check handle: same account or new handle with proof--> cleared
```

## Client-side model

- `Directory` (bluesky.ts): `lookUp(handle, domain) -> {handle, did, displayName, avatar, evidence}`, `resolve(handle) -> did | null`, `handleOf(did) -> handle | null`; errors `NotFound`, `NoNameBack`, `Unreachable`.
- `CatalogueApi`: `accounts()`, `addAccount(...)`, `setActive(id, active)`, `remove(id)`, `updateHandle(id, handle, evidence)`, `setHidden(sourceId, hidden)`, `isAdmin()`.
- `SettingsApi`: `theme()`, `saveTheme(theme)`.
