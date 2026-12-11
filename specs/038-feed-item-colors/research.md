# Research: Feed item colors and logos (spec 038)

## R1. Type color values and shades

- **Decision**: Tokens per mode, computed with the existing WCAG helper (`packages/ui/src/tokens/contrast.ts`) and fixed as literal hex values in `tokens.ts`:

  | Type | Light bar (≥3:1 on #F1F2EE) | Light text (≥4.5:1) | Dark bar and text (on #000) | E-ink |
  | --- | --- | --- | --- | --- |
  | Newsletter (coral #F96E46) | #E36440 (3.0:1) | #B34F32 (4.6:1) | #F96E46 (7.3:1) | #000000 |
  | News (cobalt) | #2543B8 (7.3:1) | #2543B8 | #7F9BFF (8.0:1) | #000000 |
  | Bluesky (sage #52796F) | #52796F (4.3:1) | a deeper sage reaching 4.5:1 | a lighter sage reaching 4.5:1 | #000000 |

  The sage shades are computed the same way when the tokens are written (exact values recorded in `contracts/ui-tokens.md` at implementation, checked by the token test). Tints for monograms are 18% of the base color over the ground, with ink text (contrast checked in the test).
- **Rationale**: Chris picked coral for newsletters and cobalt for news from mockups that showed exactly these shades (design `png/Main.png`). The light coral fails 4.5:1 as text (2.5:1), so the time uses a deeper coral of the same hue, as the mockups showed.
- **Alternatives considered**: Using coral as-is for text in light mode (fails WCAG); a single shade per mode for bar and text (the bar would be visibly darker than the chosen coral).

## R2. Replacing the accent with ink and weight

- **Decision**: `--nr-color-accent` is deleted. Each use becomes:
  - Focus rings (`outline: var(--nr-bar-width) solid accent`): `outline: 0.1875rem solid var(--nr-color-ink)` with `outline-offset: 0.1875rem` (3px ink, 3px gap; e-ink keeps its 4px bar width). Ink on ground is far above 3:1 in every mode.
  - Selected tab (NavTabs top border) and sidebar entry (left border): ink border at `calc(var(--nr-bar-width) + 0.0625rem)` (4px) plus bold label.
  - Switch on and radio selected: ink fill, ground knob or dot; switch off keeps an outlined track with a heavier border.
  - CountBadge: ink ground, ground-colored text, bold.
  - Notices and alerts (`state.css`, `feedHidden.css`, sign-in panel, sources notes): ink left bar at twice the bar width, as now.
  - Text links that used the accent: ink, underlined, semibold.
  - Unread counts (`nr-count--some`) take the type color of their row instead (FR-007).
- **Rationale**: Chris's issue #50 asks for monochrome with heavier borders; the mockups' Controls boards show every case.
- **Alternatives considered**: Keeping a neutral gray accent (would still read as an accent, and fails 3:1 for rings in dark mode at mid grays).

## R3. Read items in grayscale

- **Decision**: `filter: grayscale(1)` on images inside read feed items (lead image, thumbnail, logo picture), and on read monograms a neutral tint (line color mix) with ink2 text. Removed when the item is marked unread.
- **Rationale**: CSS filter is supported by every target web view (Chromium, WebKit) and needs no second image; issue #56 asks only for grayscale.
- **Alternatives considered**: Lowering opacity as well (hurts text-free picture recognition and was not asked for); server-side grayscale copies (stores images, against spec 018).

## R4. Where the worker gets the avatar

- **Decision**: From the `author` view of the account's own posts in `app.bsky.feed.getAuthorFeed`, which the worker already calls every run. Checked live on Dec 11, 2026: `getAuthorFeed?actor=tampabaytimes.bsky.social` returns `post.author.avatar` = `https://cdn.bsky.app/img/avatar/plain/did:plc:4dgnxskrhxcuarkyb4wk5tfd/bafkrei…`, the same value as `app.bsky.actor.getProfile`. Only entries whose `post.author.did` equals the account's DID count (reposts carry another account's author). An author view with no `avatar` key means the account has no picture: store null. A run with no own posts in the window leaves the stored value unchanged.
- **Rationale**: No extra request per account per run, so polling stays as polite as today (constitution VIII); the value refreshes whenever the outlet posts, which is many times a day for every seeded outlet.
- **Alternatives considered**: Calling `getProfile` each run (one more request per account); calling it on the 24-hour handle check (adds a code path; feed-based capture already covers it).

## R5. How readers read the avatar

- **Decision**: `source_accounts` stays service-role only (spec 018). A new `security definer`, `stable` SQL function `public.source_logos()` returns `(source_id, avatar_url)` for the oldest active account with a picture of each active source. `feed_items` (security invoker) adds `source_avatar_url` by joining it; `feed_unread_counts()` adds `avatar_url`. Execute is granted to `authenticated` only.
- **Rationale**: Exposes nothing beyond public Bluesky profile pictures; no broad read policy on `source_accounts` (which holds failure counts and handle state). A function avoids Supabase's lint against security-definer views.
- **Alternatives considered**: A copy of the avatar on `sources` (two places to keep in sync); a select policy on `source_accounts` for readers (exposes operational columns).

## R6. Monogram initials

- **Decision**: `initials(name)`: split on whitespace, drop words with no letter or digit, take the first letter or digit of the first two words, uppercase with the locale-independent `toLocaleUpperCase('en')`; for one word, one letter; none left, a generic glyph (newsletter: mail icon; outlet: news icon). Graphemes are read with `Intl.Segmenter` so accented and non-Latin letters stay whole; reading order follows the string, so right-to-left names keep their order.
- **Rationale**: Matches the mockups ("MS", "SF", "P") and the spec's edge cases.
- **Alternatives considered**: Up to three letters (crowds a 20px circle).

## R7. Logo image loading and fallback

- **Decision**: `<img alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">`; on `error` the component swaps to the monogram and remembers the failed address for the session so it does not retry on every render. Sizes: 1.25rem in the feed, 1.75rem on Sources rows, 1.5rem in the filter list (as mocked). E-ink: grayscale with a 2px black ring.
- **Rationale**: Decorative image (the label names the source), no broken-image icon (SC-005), no tracking referrer to the CDN.
- **Alternatives considered**: Preloading all logos (wasted requests on hidden outlets).

## R8. Ordering on Sources and in the filter list

- **Decision**: Sources renders the Newsletters section before Outlets. The filter list sorts its options newsletters first, then outlets, each alphabetical as today (`feed_unread_counts` already orders by kind then name; the client re-orders kinds explicitly instead of relying on the alphabet).
- **Rationale**: Issue #68 and clarify Q2 (same look and order as Sources).
