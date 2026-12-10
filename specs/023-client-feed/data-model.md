# Data model: Client feed

## Feed entry (view `public.feed_items`, schema `feed-entry.schema.json` 2.0.0, breaking: new required fields)

| Field | Type | Notes |
| --- | --- | --- |
| id | uuid | Item id |
| feed_time | timestamptz | Sort key, newest first; ties broken by id |
| item | jsonb (Item) | The whole item row (news, newsletter, Bluesky) |
| is_read | boolean | This reader has a `reader_item_state` row |
| read_at | timestamptz or null | When it was marked read |
| source_id | uuid or null | **New.** The outlet, for news |
| sender_id | uuid or null | **New.** The newsletter sender |
| source_name | text | **New.** Outlet name, sender display name or address, or the Bluesky handle |
| source_kind | `outlet`, `newsletter` or `bluesky` | **New.** |

Visibility (security invoker, so the item policies apply): every news item; the reader's own newsletters; Bluesky posts from accounts the reader selected. No `reader_sources` condition any more (clarify Q1).

## Read state (`public.reader_item_state`, unchanged)

Row present = read. Insert to mark read (duplicates ignored), delete to mark unread. Owner-only policies.

## Functions (new, security invoker, granted to `authenticated` only)

- `feed_unread_counts()` → rows of `(source_id, sender_id, source_name, source_kind, unread, total)` for every active catalogue outlet, every approved sender of the caller and every source with an item in the caller's feed; unread may be 0; total is the source's item count (the filter hides rows with total 0). Total unread is the sum.
- `mark_all_read(p_up_to timestamptz, p_source_id uuid default null, p_sender_id uuid default null)` → `setof uuid`: marks every unread feed entry with `feed_time <= p_up_to` (and the given source or sender when set) read, returns the ids it marked.
- `mark_items_unread(p_item_ids uuid[])` → `integer`: deletes the caller's read rows for those ids, returns how many.

## Newsletter body (`public.newsletter_bodies`, unchanged)

`item_id`, `owner_id`, `html`. Read by the reader who owns it. Missing row means the newsletter is no longer available (edge case).

## Client-side models

- **FeedItemView**: `FeedItemModel` from `packages/ui` plus `id`, `feedTime`, `kind` (`article` for news, `newsletter`, `bluesky`), `url`, `sourceKey` (`source:<id>` or `sender:<id>`), `dayLabel`.
  - news → `article`; `variant: 'lead'` for the first item of the list when it has an image, else `compact`; `image` from `item.image_url` (none → no image area); `dek` from `item.description`.
  - newsletter → `newsletter`; `source` = `source_name`; `dek` = `item.description` (one-line preview).
  - Bluesky → `bluesky`; `handle` from `item.author_handle`.
  - `time`: clock time like `2:41p` for today; for earlier days the same clock time under a day heading ("Yesterday", then weekday and date).
- **Filter**: `{ kind: 'all' } | { kind: 'source', sourceId } | { kind: 'sender', senderId }`, kept in the URL query (`?source=` / `?sender=`) so Back to Feed restores it.
- **Read queue** (`localStorage` key `nr.readQueue.v1`): map of item id → `'read' | 'unread'`; latest wins.
- **Feed state**: pages loaded, `hasMore`, `newCount`, `unreadTotal`, `status` (`loading`, `ready`, `error`, `offline`), pending "Mark all read" undo `{ ids, expiresAt }`.

## State transitions

- unread → read: open (news tab or newsletter frame), item menu "Mark read", "Mark all read".
- read → unread: frame "Mark unread", item menu "Mark unread", Undo after "Mark all read".
- Never by scrolling.
