# Data model: Sources shows followed outlets, with an Add new sources flow

No database or contract change. The feature reads and writes what already exists.

| Thing | Where it lives | Use here |
| --- | --- | --- |
| Outlet | `sources` (id, name, domain, active) via `CatalogueApi.outlets()` | Names, websites, active flag. Discover shows active outlets only. |
| Followed outlet | `reader_sources` (owner_id, source_id), spec 062 | New `CatalogueApi.chosen()` reads the reader's ids; `setChosen(id, bool)` (exists) follows or stops following. |
| Outlet logo | `feed_unread_counts().avatar_url` via `FeedApi.unreadCounts()` | Logos on rows and cards; initials when none. |
| Recent stories | `feed_items` filtered by `source_id`, newest first, via `FeedApi.page` | Two headlines per card (`limit: 2`); a page in the preview. |

## Client state (per screen)

- **Sources**: `outlets`, `chosen: Set<string>`, `counts`, `busy: Set<string>`, `undo: { outlet } | null`, `openRow: string | null` (revealed or menu-open row).
- **Discover**: `query`, `cards: { outlet, logo, stories: FeedEntry[] | 'error' }[]`, `chosen`, `busy`.
- **Preview**: `outlet`, `entries`, `chosen`, `busy`.

State transitions for one outlet: not followed → (Follow, saving) → followed → (Stop following, saving) → not followed (Undo within 6 s → followed). A failed save returns to the previous state with an alert.
