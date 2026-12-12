# Research: Cleaner newsletter preview text

The findings page with all 28 examples is at https://claude.ai/artifact/9kRiZLUuxvtZUvqm2pQFDQ. It was built from read-only dev queries on Dec 12, 2026.

## R1. Where the ugly preview comes from

- **Finding**: `build.plain_description` uses `message.text` (the text/plain part), or else the HTML as text. It collapses whitespace and cuts at 300 characters, with no filtering.
- **Platforms**: Substack starts with "View this post on the web at <url>" and inlines links as `[ https://substack.com/redirect/… ]`. beehiiv starts with "---------- View image: (url) Caption:". HubSpot prints the image file name plus a tracking link. Axios, NYT and Cautious Optimism repeat the subject and sender, then add "View in browser", "Presented by", the byline and the date. Padding characters come through as visible junk.
- **Result**: 0 of 28 sampled previews were clean.

## R2. Preview source order

- **Decision**: preheader → first real paragraph → Gmail snippet (cleaned) → none.
- **Rationale**: Preheader alone was clean on 25 of 28. The 3 misses were transactional (a receipt, a welcome note and a delivery test), and the paragraph fallback fixes all 3. The Gmail snippet was clean on only 15 of 22, because without padding it runs on into "View in browser…", so it comes last.
- **Alternatives considered**: a readability extractor (trafilatura, 15 of 28, heavy dependency); an LLM summary (cost, privacy, Google Limited Use disclosure). Both rejected in research; Chris chose the recommendation.

## R3. Finding the preheader

- **Decision**: Walk the elements of `<body>` in document order and stop after 400 elements. The first element counts if its inline style hides it (`display:none`, `max-height:0`, `opacity:0`, `mso-hide:all`, `font-size:0`, `visibility:hidden`) or its class contains `preheader` or `preview`, and its cleaned text has at least 15 characters. Skip `style`, `script` and `head`.
- **Rationale**: Litmus's well-known technique hides the preview text near the top of the body. The 400-element cap keeps hidden tracking text deep in the body from being used.
- **Trailing date**: Axios appends " | Friday, December 11, 2026"; a regex strips a trailing `| Weekday, Month D, YYYY`.

## R4. Padding characters

- **Decision**: Replace with a space and collapse: U+00A0, U+00AD, U+034F, U+2007, U+200B–U+200F, U+2060, U+FEFF, U+2800, U+3164. Then unescape HTML entities.
- **Rationale**: Seen in the sample: U+034F with U+00A0 (Substack, NYT, Heatmap), U+200E/U+200F (Cautious Optimism), U+FEFF and U+200C (beehiiv).

## R5. "Real paragraph" rule

- **Decision**: Use leaf block elements (`p`, `td`, `div`, `li`, `h1`–`h3` with no nested block). Skip hidden ones. A block qualifies with at least 8 words, link text under half of its text, no `http`, not starting with the subject plus little else, and no boilerplate prefix. Boilerplate covers: view in browser or on the web, view online, read online, presented by, sponsored by, unsubscribe, subscribe, sign up, upgrade, share, listen, caption, view image, get the app, ©, manage or update preferences, "you're receiving", "you're in the free tier", free preview, "this email", advertisement, "thank you for reading", "give a year", "save N%", "become a member" or "become a supporter", "follow us", "mentioned in this edition", bylines ("By A, B and C"), weekday or month-date lines, 🔒 ⏳ ⚡ paywall markers, and photo credits ("… for The New York Times", "Food Stylist:").
- **For plain text only**: when there is no HTML, paragraphs are text blocks split on blank lines, with the same rules.
- **Rationale**: Covers every failure seen in the sample. The list is tuned on that sample, so new senders may need more patterns. Raising the rules version re-runs the backfill (FR-014).

## R6. Trim

- **Decision**: Max 200 characters. Cut at the last ". ", "? " or "! " beyond 100 characters, else at the last space, add "…" and strip trailing `,;:`.

## R7. Backfill mechanics

- **Decision**: A new nullable `newsletter_bodies.preview_version smallint` (check ≥ 1) with a partial index on `owner_id` where it is null. The worker asks PostgREST for up to 50 bodies of the owner with `preview_version` null or below the current version. The select embeds `items(title)` through the existing foreign key from `newsletter_bodies.item_id` to `items.id`. For each body it computes the preview, PATCHes `items.description` (skipped for the "too large" note), then PATCHes `newsletter_bodies.preview_version`. If one body fails, it is logged and the step moves on; that body is retried next run.
- **Rationale**: This follows spec 044's `featured_checked_at` pattern. It needs no SQL function, and it is idempotent.
- **Ordering**: Newest first (`created_at.desc`), so the feed's top cards are fixed in the first run.

## R8. Snippet in the backfill

- **Decision**: The backfill passes no snippet, because snippets are not stored for approved mail. If neither the preheader nor a paragraph qualifies, the description becomes null (FR-010).
