# Research: Newsletter featured images (spec 044)

Facts checked in the repository on Dec 11, 2026, at main `1874544`.

## R1. Which pictures the reading view shows today

- `apps/client/src/feed/newsletterHtml.ts` (`prepareNewsletter`) keeps only remote `http(s)` pictures (and `data:` URIs); every other `<img>`, including `cid:` pictures that point at email attachments, is removed. Pictures with a declared width or height of 2 px or less are dropped as tracking pixels. Remote CSS pictures are stripped.
- The Gmail worker stores attachment pictures in the private `newsletter-images` bucket (`newsletter_images` rows with byte size, type and Content-ID, path `<owner>/<item>/<n>`), but no client code reads them yet.

**Decision**: candidates are (a) remote `http(s)` `<img>` pictures that the reading view would show, and (b) stored attachment pictures whose Content-ID the HTML references as `cid:`. A stored attachment that the HTML never references (an attached file, not part of the layout) is not a candidate.
**Rationale**: the featured picture must be one the reader sees in the letter.
**Alternatives**: all stored attachments (rejected: may pick a picture that is not in the letter); remote only (rejected: spec FR-001 includes email pictures, and the cost is small).

## R2. Where and when the choice is made

**Decision**: the Gmail worker chooses, in two places:
1. When it stores a letter from a sender whose `always_load_remote_images` is true (the sender row is already loaded per message).
2. In a catch-up step at the end of each reader's sync: letters from the last 30 days, from senders set to always load images, that have never been checked, up to 20 letters per reader per run (oldest unchecked first is wrong for the feed; newest first, so the top of the feed fills first).

Letters from other senders are not checked at all. Turning the setting on is picked up by the catch-up within one run (about 10 minutes, Render cron). Letters stored before this feature ships are picked up the same way (the last 30 days only).

A letter is marked checked whether or not a picture qualified, so the catch-up never re-measures it. The mark lives on `newsletter_bodies` (one row per letter, owner-scoped, deleted with the item).

**Rationale**: keeps remote requests limited to senders the reader allowed (clarify Q3), gives the 30-day catch-up (clarify Q4) with one indexed query, and needs no trigger on the senders table.
**Alternatives**: a database trigger queueing work when the setting changes (rejected: more moving parts; the catch-up query covers it and also covers letters stored before the feature); choosing in the client (rejected: the feed would have to download every letter's HTML).

## R3. Measuring picture sizes without new dependencies

**Decision**: a small pure-Python header reader in the worker (`imagesize.py`) for PNG, GIF, JPEG (SOFn markers, skipping APPn/EXIF segments) and WebP (VP8, VP8L, VP8X). It reads at most the first 256 KiB of a remote picture (streamed with `httpx`), and the stored bytes for attachments. Unknown formats (SVG, AVIF, BMP, broken files) return no size and are not candidates.
**Rationale**: no Pillow (large binary wheel, decoding risk) for four header formats; fully unit-testable from small byte fixtures.
**Alternatives**: Pillow (rejected: heavy dependency to read headers); the `imagesize` package (rejected: one more pinned dependency for ~80 lines).

## R4. Remote requests: politeness and limits

**Decision**: one shared `httpx.AsyncClient` per run with the worker's user agent (`POLLER_USER_AGENT` and `POLLER_CONTACT`, as the news worker), no `Referer`, no cookies, `follow_redirects=True` (max 3), 5 s timeout per picture, at most 12 remote candidates per letter, 4 at a time, and a 10 s budget per letter (SC-004). Pictures whose declared HTML size makes them hopeless (declared width < 100 or height < 50, or 2 px or less) are skipped without a request. Any error or non-image response means "no size".
**Rationale**: FR-007 and SC-004; the declared-size prefilter avoids most icon and spacer requests.

## R5. The rule

**Decision**: `choose(candidates)` in `featured.py`: keep candidates with width ≥ 300, height ≥ 150, width/height ≤ 3 and ≥ 0.5; dedupe by URL or storage path; take the largest area; collect, in reading order, up to 3 candidates with exactly that width and height. Constants in one place (`MIN_WIDTH`, `MIN_HEIGHT`, `MAX_WIDE`, `MAX_TALL`, `MAX_PICTURES`).

## R6. Data shape and feed delivery

**Decision**:
- `newsletter_images` gains nullable `width` and `height` (positive integers), filled when the worker stores an attachment it can measure.
- New table `newsletter_featured_images` (owner-scoped, `item_id` FK on delete cascade, `position` 1–3, exactly one of `url` or `image_id` (FK to `newsletter_images`, on delete cascade), `width`, `height`). Readers select their own rows; only the service role writes.
- `newsletter_bodies` gains nullable `featured_checked_at`.
- The `feed_items` view gains `featured_images` (appended last): a JSON array of `{url, storage_path, width, height}` in position order, only when the item is a newsletter whose sender has `always_load_remote_images` true, else null. `feed-entry` schema gains the field.
- Contract 4.5.0 (spec 043 takes 4.4.0); migration timestamp after 043's (`20261211230000_newsletter_featured_images.sql`, re-checked when 043 merges).

**Rationale**: the view applies the sender setting at read time, so switching it off hides pictures on the next feed load with no worker work (FR-009, SC-003). Deletion follows existing cascades (item, sender rejection and Gmail disconnect delete items; `newsletter_images` cascade).
**Alternatives**: a jsonb column on `items` (rejected: `items` is shared with news and has its own schema family; a table keeps RLS and cascades simple); `items.image_url` (rejected: one picture only, and it would show regardless of the sender setting).

## R7. Showing stored attachment pictures in the feed

**Decision**: the client asks Storage for signed URLs (`createSignedUrls`, 1 hour) for the page's `storage_path` entries in one call per feed page, then treats them like remote pictures. Remote pictures load with `referrerPolicy="no-referrer"`, `loading="lazy"`, `decoding="async"`. The demo backend uses inline SVG pictures.

## R8. Card layout (Chris, Dec 11)

**Decision**: newsletters follow the news rule in `toView`: index 0 with a picture is the lead card; every other item uses the 76 px thumbnail. `FeedItemModel` gains `images` (1–3); `FeedItem` renders a collage in the lead space (2:1) or the thumbnail (square): 2 = side by side, 3 = one large plus two small. A picture that errors, or loads with natural width < 300 or height < 150, is dropped; when none are left the card falls back to the no-picture layout. Read cards are grayscale through the existing `data-read` rule; e-ink grayscale through the existing mode rule.

## R9. Coordination with spec 043 (feature H)

043 also replaces the `feed_items` view and the `feed-entry` schema (4.4.0). Whichever merges second merges main, re-applies its view column on top of the other's view definition, renumbers the contract version and orders its migration after the other's. Coordinated through the coordinator.
