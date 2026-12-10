# Research: Client feed

All Technical Context items were known; these are the design decisions behind them.

## R1. Which news a reader sees, and where the source name comes from

- **Decision**: Replace `public.feed_items` (new migration) so news is shown for every catalogue source (no `reader_sources` check, per clarify Q1), newsletters stay limited to their owner by the items policy, and Bluesky posts keep their existing follows rule. The view gains `source_id`, `sender_id`, `source_name` (the outlet's name, or the sender's display name falling back to its address) and `source_kind` (`outlet`, `newsletter`, `bluesky`). `reader_sources` stays in the schema for UI step 3.
- **Rationale**: On dev on Dec 10 `reader_sources` had 0 rows, so the old view showed none of the 311 news items. Keeping `source_id` and `sender_id` as plain columns lets a filter such as `source_id=eq.X` reach the existing partial indexes (`items_news_feed_idx`, `items_newsletter_feed_idx`); filtering on a `coalesce` would not.
- **Alternatives**: Auto-insert a `reader_sources` row per source at sign-in (more moving parts, and a new source would need a backfill); joining names in the client with separate `sources` and `newsletter_senders` queries (two extra round trips per page).

## R2. Paging and polling

- **Decision**: Keyset paging, 30 rows a page, ordered `feed_time desc, id desc`, next page with `or=(feed_time.lt.T,and(feed_time.eq.T,id.lt.I))`. Polling asks for `count=exact, head=true` of rows with `feed_time > newest shown` every 2 minutes and on `visibilitychange`/`focus`; when the list is scrolled to the top the new rows are fetched and prepended, otherwise the count drives the "N new" pill.
- **Rationale**: Offset paging shifts when new items arrive; keyset matches `items_feed_idx`. A head count is cheap and moves no rows the reader is looking at.
- **Alternatives**: Supabase Realtime on `items` (needs Realtime enabled for the table and does not respect the view; more infrastructure for a 10-minute ingest cadence).

## R3. Read state, "Mark all read" and Undo

- **Decision**: Single item: `insert` into `reader_item_state` with `onConflict` ignore (read) and `delete` by `item_id` (unread), both existing grants and policies. "Mark all read": new function `mark_all_read(p_up_to timestamptz, p_source_id uuid default null, p_sender_id uuid default null) returns setof uuid` (security invoker), which inserts state for every unread row of `feed_items` at or before `p_up_to` matching the filter and returns the ids it marked. Undo: `mark_items_unread(p_item_ids uuid[]) returns integer`, deleting the caller's state rows for those ids. Unread counts: `feed_unread_counts() returns table (source_id, sender_id, source_name, source_kind, unread bigint)`.
- **Rationale**: A view of hundreds of unread rows would make a client-side bulk insert or a `delete ... in (...)` URL very long; a function takes the bounds in one call and returns exactly what Undo must restore. `p_up_to` is the newest feed time shown when the reader confirmed, so items arriving meanwhile stay unread (spec edge case). Security invoker keeps row-level security in charge.
- **Alternatives**: A "read up to" watermark per reader (changes read semantics for every item and the existing contract); client-side loops (slow, partial failure).

## R4. Showing newsletter HTML safely

- **Decision**: Sanitize the stored HTML in the client with DOMPurify 3.5.1 (`WHOLE_DOCUMENT`, forbid `script`, `iframe`, `object`, `embed`, `form`, `base`, `meta`, `link`, event handlers). Replace each remote `img` (any `src` that is not `data:`) with a "Remote image hidden" placeholder of the same width where known; drop `srcset`, CSS `url()` in style attributes and style blocks, and tracking pixels (1×1). Render in an `iframe` with `srcdoc`, `sandbox="allow-popups allow-popups-to-escape-sandbox"` (no `allow-scripts`, no `allow-same-origin`), a CSP `<meta>` of `default-src 'none'; img-src data:; style-src 'unsafe-inline'; font-src data:`, and `<base target="_blank">` so links open in a new tab (spec US2 scenario 6). `referrerpolicy="no-referrer"`.
- **Rationale**: The Gmail worker stores the email's HTML as received (`build.py`, `body_html`), so the client is the only place it can be cleaned. Belt and braces: sanitizing removes scripts and remote fetches; the sandbox stops script execution and access to the app's origin even if something slips through; the CSP blocks any remote load the sanitizer missed. DOMPurify is the standard, maintained sanitizer (npm `dompurify` latest 3.5.1, checked Dec 10).
- **Alternatives**: Sanitize in the worker (changes merged ingest code and old rows stay unsafe); sandbox alone (would still fetch remote images and trackers).

## R5. Opening news on web

- **Decision**: A news item is a link-like action that calls `window.open(url, '_blank', 'noopener,noreferrer')` inside the tap handler, then marks the item read. If `window.open` returns `null` (blocked), the item stays unread and a status message offers the link.
- **Rationale**: Clarify Q3. Opening inside the user's click is allowed by pop-up blockers. `noopener` keeps the publisher page from reaching the app.

## R6. Demo backend for the gates

- **Decision**: `data/backend.ts` returns the Supabase-backed `FeedApi` when `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` are set; otherwise, only in development builds (`import.meta.env.DEV`), an in-memory demo backend with sample data (headlines labelled as samples, the five dev outlets, two sample newsletters). The demo reader is signed in, except on `/sign-in`, which shows the sign-in page signed out so the gates can check it. Production builds without configuration show the existing configuration error.
- **Rationale**: Snug and `record:ui` start `pnpm dev:web` with no backend; without fixtures they could only check an error page. Playwright suites keep testing the real Supabase code paths against the stubbed REST API.

## R7. Offline read changes

- **Decision**: Read and unread changes are applied to the list at once and sent; on a network failure they go to a small queue in `localStorage` (latest change per item wins) and are flushed on the `online` event and at the next successful poll. An offline notice shows while `navigator.onLine` is false or the last request failed with a network error.
- **Rationale**: FR-025, without a service worker (out of scope for web v0).

## R8. Item actions without opening

- **Decision**: Add an optional `onMenu` to `FeedItem` in `packages/ui`, fired on `contextmenu` (right click and long press on touch browsers, which fire it) and on the menu key or Shift+F10. The client shows a bottom sheet (phone) or anchored menu (desktop) with "Mark unread" or "Mark read", "Open in new tab" (news) or "Open" (newsletter), and "Share".
- **Rationale**: `FeedItem` is one button, so a second nested button is not valid HTML; a context menu keeps the card as drawn. Keyboard users get the same actions (FR-011a).

## R9. Newsletter notice

- **Decision**: Add an `ImagePrompt` state `'notice'` in `packages/ui` that shows only the one-line text "Remote images and trackers are hidden." with no buttons; UI step 2 switches to `'prompting'`.
- **Rationale**: Clarify Q2; keeps the frame's layout identical when step 2 adds the buttons.
