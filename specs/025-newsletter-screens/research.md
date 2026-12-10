# Research: Newsletter screens

## R1. Changing a sender's status from the client

- **Decision**: `update newsletter_senders set status = … where id in (…)` through PostgREST (`.update({ status }).in('id', ids)`), one request for a single decision or for "Reject all waiting". Undo is the same update back to the previous status for the same ids.
- **Rationale**: Migration `20261208150100` already grants `update (status)` to `authenticated` with an owner-only policy; the before-update trigger stamps `decided_at`, and the after-update trigger deletes the sender's items when it becomes `rejected`. A waiting sender has no items, so rejecting and undoing it loses nothing (clarify Q3). An approved sender's delete cannot be undone (clarify Q5), so that path confirms first.
- **Alternatives**: A new RPC for bulk decisions (unneeded; the update is atomic per request); delaying deletes for Undo (rejected in Q5).

## R2. "Reject all waiting" scope

- **Decision**: The client sends the ids of the waiting senders it has loaded at the moment of confirming, filtered server-side with `status = 'pending'` as well, so a sender that was decided elsewhere is not touched and a sender that arrived after loading is not rejected unseen.
- **Rationale**: FR-006 says "every sender waiting at that moment"; the reader only confirms what they saw.

## R3. Stored-newsletter counts per approved sender

- **Decision**: `select sender_id from items where sender_id in (<approved ids>)` and count on the client; one request when the Approved group loads, and a head count (`count: 'exact', head: true`) for the one sender in the reject confirmation.
- **Rationale**: PostgREST aggregates are off by default on Supabase; items per reader are few (16 on dev). RLS on `items` already limits rows to the reader's own.
- **Alternatives**: Reuse `feed_unread_counts.total` (spec 024 is changing that function for hidden outlets; avoid coupling).

## R4. Waiting count for the badge

- **Decision**: `select id from newsletter_senders where status = 'pending'` with `count: 'exact', head: true`; refreshed every 2 minutes and when the window regains focus (same cadence as the feed, spec 023 FR-009), and set immediately from the senders screen after each decision and Undo.
- **Rationale**: Cheap head request; one shared hook in the app shell so the tabs, sidebar and Sources row agree.

## R5. Loading remote images safely

- **Decision**: `sanitizeNewsletter(html, { mode, images })` where `images: 'hide'` keeps today's behaviour and `'load'` keeps `http(s)` `<img>` elements (with `referrerpolicy="no-referrer"`, `loading="lazy"`, `decoding="async"`) but still drops images of 2 px or less, `srcset`, `background` attributes and CSS `url()` values. The frame's CSP becomes `img-src data: https: http:` only in load mode (implementation note, Dec 10: `http:` is allowed because the local sample app serves its demo picture over http; on the https site browsers upgrade or block mixed-content images themselves), and the frame also gets `<meta name="referrer" content="no-referrer">`; everything else stays `default-src 'none'`. The sanitizer is `prepareNewsletter` (returning `{ html, hiddenImages, imageUrls }`); `sanitizeNewsletter` stays as a wrapper returning only the HTML. The sandbox stays `allow-popups allow-popups-to-escape-sandbox` (no scripts, no same-origin, no forms). The sanitizer also returns how many remote images it hid, so the prompt is shown only when there is at least one (FR-015, spec scenario 2.5).
- **Rationale**: Keeps the existing security model and its tests; images come straight from senders' servers (clarify Q4).
- **Broken images (FR-020)**: The frame cannot run scripts, so `onerror` is not available. In load mode the frame style gives images `color: transparent` and a zero-size fallback via `img:not([src]), img[alt]{font-size:0}` is not reliable across browsers; instead the client preloads each kept image URL with `new Image()` (referrer policy no-referrer) before writing the frame, and replaces any that fail (or take longer than 8 s) with its alt text in a span, or removes it when there is no alt. The preload and the frame share the browser cache, so each image is fetched once.
- **Alternatives**: An image proxy (rejected, Q4); letting scripts run in the frame (breaks the sandbox).

## R6. Which sender a newsletter belongs to

- **Decision**: `feed_items` already exposes `sender_id`; the Letter view reads the sender row (`id, address, display_name, always_load_remote_images`) by id when it opens. That decides the initial state: `always` → images load at once; otherwise `prompting` when hidden images exist.
- **Rationale**: Works whether the newsletter was opened from the list or by its address.

## R7. Settings file shared with spec 024

- **Decision**: Spec 024 splits `Settings.tsx` into `SettingsAccount`, `SettingsDisplay` and `SettingsGmail` (a plain move). This feature edits only `SettingsGmail.tsx`. If 024 has not merged when 025 implements, 025 makes the same plain move itself (identical file name and export) so the later merge of main keeps both sides; the 024 thread agreed to this on Dec 10. Update Dec 10 (Chris): the senders row and screen move to Sources. 025 waits for PR 37 to merge (spec-check refuses a 025 PR that carries 024's spec), merges main in, then adds the row and the nested `/sources/senders` route to 024's `Sources.tsx`; the 024 thread agreed and adds nothing for senders.

## R8. Navigation badge in the design system

- **Decision**: `NavTabs` and `NavSidebar` take `badges?: Partial<Record<Place, number>>`; a count above 0 draws a small square badge (accent background, on-accent text; e-ink black with white text) and adds ", N senders waiting" to the item's accessible name via a `badgeLabel` function prop (default "N new"). Shown as "99+" above 99.
- **Rationale**: Matches the approved mockups; keeps nav components generic.

## R9. Optimistic updates and failures

- **Decision**: Decisions move the row at once and show the message with Undo for 6 s (same `UNDO_MS` as Mark all read). On failure the row goes back and an error message says the change was not saved (FR-005). Only one Undo message at a time; a new decision replaces it.
