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

### `public.outlet_requests` (schema `outlet-request.schema.json`, Dec 10 update)

| Column | Type | Rules |
| --- | --- | --- |
| `id` | uuid | primary key, default `gen_random_uuid()` |
| `owner_id` | uuid | references `auth.users` on delete cascade; the asking reader |
| `name` | text | 1 to 120 characters, trimmed |
| `website` | text | 1 to 300 characters, as typed |
| `domain` | text | bare lower-case domain made from `website`; must contain a dot |
| `note` | text, null | up to 500 characters |
| `status` | text | `waiting`, `added` or `not_added`; default `waiting` |
| `created_at` | timestamptz | default `now()` |
| `answered_at` | timestamptz, null | set when status leaves `waiting` |

Unique partial index on `(owner_id, domain)` where `status = 'waiting'`. RLS on: `select` where `owner_id = auth.uid()`; no insert, update or delete grant (writes go through the functions below).

State: `waiting --admin answers--> added | not_added` (final; a reader may ask again later for a not-added domain).

## Changed

### `public.feed_items` view (schema `feed-entry.schema.json`)

Adds `hidden boolean not null`: true when the caller has a `reader_hidden_sources` row for the entry's `source_id`. Always false for newsletters and Bluesky posts. Required in the schema (major contract version).

### `public.feed_unread_counts()`

Returns one more column, `hidden boolean`, true for an outlet the caller hid. Counts still include the outlet's items (so its Sources row can say what is there), but the feed header's total excludes hidden rows (client sums only rows with `hidden = false`).

### `public.mark_all_read(p_up_to, p_source_id, p_sender_id)`

With no filter, skips entries where `hidden`. With an outlet filter, behaves as before.

## Existing, used as is

- `public.reader_settings (owner_id, theme, updated_at)`: theme is `system | light | dark | eink`; the client upserts its own row.
- `public.sources`: the outlet. The app never inserts, updates or deletes outlets (in-app adding withdrawn Dec 10); `request_outlet` reads `domain` to refuse requests for outlets already listed.
- `public.source_accounts`: admin functions write only `source_id`, `did`, `handle`, `active`, `evidence`, `checked_at`, `handle_mismatch_since` (the CLI's `OWNED` columns). Reading health stays the ingest's.

## Admin functions (all `security definer`, `search_path = ''`, call `is_admin()` first, raise `42501` otherwise)

| Function | Does | Errors |
| --- | --- | --- |
| `is_admin() returns boolean` | Whether the caller is in `admins` (granted to `authenticated`) | none |
| `admin_accounts()` | Every account with its outlet and health, plus the outlet's item count | `42501` |
| `admin_set_account_active(p_id uuid, p_active boolean)` | Pause or resume | `42501`, `P0002` unknown id |
| `admin_remove_account(p_id uuid)` | Deletes the account; items stay (`item_posts.account_id` is set null by the existing FK) | `42501`, `P0002` |
| `admin_update_account_handle(p_id uuid, p_handle text, p_evidence text)` | Stores the handle and proof, sets `checked_at = now()`, clears `handle_mismatch_since`. Re-checks `domain_handle` evidence against the outlet's domain | `42501`, `22023`, `P0002` |

| `admin_outlet_requests() returns table(domain, name, website, note, owner_email, created_at, id)` | Waiting requests, newest first, with each asking reader's email | `42501` |
| `admin_answer_outlet_requests(p_domain text, p_status text) returns int` | Sets every waiting request for the domain to `added` or `not_added` and `answered_at = now()`; returns how many | `42501`, `22023` |

## Reader function (`security definer`, any signed-in reader)

| Function | Does | Errors |
| --- | --- | --- |
| `request_outlet(p_name text, p_website text, p_note text) returns uuid` | Stores a waiting request for `auth.uid()` after the checks in research R8 | `22023` (empty, too long, not a web address), `23505` (outlet already listed, or already asked), `54000` (10 waiting) |

## State transitions (account)

```
(none) --added with the CLI--> active
active --pause--> paused --resume--> active
active|paused --remove--> (gone; items stay)
handle changed (set by ingest) --Check handle: same account or new handle with proof--> cleared
```

## Client-side model

- `Directory` (bluesky.ts): `lookUp(handle, domain) -> {handle, did, displayName, avatar, evidence}`, `resolve(handle) -> did | null`, `handleOf(did) -> handle | null`; errors `NotFound`, `NoNameBack`, `Unreachable`.
- `CatalogueApi`: `accounts()`, `setActive(id, active)`, `remove(id)`, `updateHandle(id, handle, evidence)`, `setHidden(sourceId, hidden)`, `isAdmin()`, `requestOutlet(name, website, note)`, `myRequests()`, `adminRequests()`, `answerRequests(domain, status)`.
- `SettingsApi`: `theme()`, `saveTheme(theme)`.
