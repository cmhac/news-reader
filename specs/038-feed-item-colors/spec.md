# Feature Specification: Feed item colors and logos

**Feature Branch**: `038-feed-item-colors`

**Created**: 2026-12-11

**Status**: Approved (colors picked by Chris; spec and clarify approved by the coordinator, Dec 11, 2026)

**UI impact**: significant

<!--
  UI impact: does this feature change what any screen shows?
  none: no. minor: yes, small (no new screen). significant: new screens or a visible redesign;
  mockups (Design artifacts) must be exported to specs/NNN-slug/design/ with a README.md and approved
  by Chris before any UI code is written. `pnpm gate spec-check` enforces this.
-->

**Input**: User description: "Feed item colors and logos (GitHub issues #50, #56, #49, #68). 1) Drop cobalt as the app-wide accent color: every place that uses the accent today (unread bar, focus rings, nav selection, switches, radio buttons, count badges, notices, links) becomes monochrome (ink), using bolder or heavier borders where the accent carried meaning. 2) Colors are tied to item type instead: cobalt for newsletters, and a new color for news items (candidates #F96E46 and #52796F plus a few others; Chris picks from mockups), with a third reserved for Bluesky posts. The type color appears mainly on unread feed items (side bar, time, logo ring), plus places where telling news from newsletters helps, such as the Sources page. 3) Read items lose all type color and their images turn grayscale (#56). 4) Logos (#49): each news outlet shows its Bluesky profile picture (avatar) beside the source label; the contract gains an avatar field on the outlet's Bluesky account that the news worker fills from the Bluesky profile; newsletters show the sender's initials in a small monogram instead of a picture. 5) Sources page (#68): newsletter senders are listed above news outlets. 6) Works in light, dark (true black) and e-ink (pure black and white, no color meaning, avatars grayscale). UI impact: significant, mockups first."

## Background

Facts this spec builds on:

1. The Kinds design system (spec 008, tokens in `packages/ui`) has one accent, cobalt (light #2543B8, dark #7F9BFF, e-ink black). It marks unread items (side bar and time), focus rings, the selected tab and sidebar entry, switches, radio buttons, count badges, notices and a few links.
2. Chris, Dec 11, 2026 (issue #50): no more cobalt as the app-wide accent; things that need an accent become monochrome with bolder or heavier borders; colors are tied to the type of item. His issue first proposed cobalt for newsletters, with #F96E46 and #52796F as candidates; after seeing the mockups he chose coral #F96E46 for newsletters and cobalt for news.
3. Chris, Dec 11, 2026: the "no orange" rule from the first design round is dropped. Type colors go mainly on unread feed items, plus places where telling news from newsletters helps, such as the Sources page; on the Sources page newsletters go on top (issue #68).
4. Issue #56: read items lose their accent colors and their images turn grayscale.
5. Issue #49: outlets get a logo, their Bluesky profile picture. Chris, Dec 11, 2026: newsletters show the sender's initials.
6. News comes from outlets' official Bluesky accounts (spec 018). Each outlet has one or more Bluesky accounts in the source accounts table; nothing stores the account's profile picture today. Bluesky's public profile lookup returns an `avatar` image address on Bluesky's image CDN. Chris decided (spec 018) that Bluesky images are shown from Bluesky's CDN and never stored.
7. The feed draws three kinds of item: news articles (from outlets), newsletters, and Bluesky posts (a kind kept for the deferred "your own Bluesky follows" feature; none are ingested today).

## Clarifications

### Session 2026-12-11

- Q: Which colors mark news and newsletters? → A: Chris, Dec 11, 2026, after the mockup options: coral #F96E46 for newsletters ("the orange is more attention-drawing") and cobalt for news, the reverse of the first proposal. Options sage, raspberry and amber were not chosen.
- Q: Which color should Bluesky posts use (none are ingested today)? → A: Sage #52796F, Chris's other candidate (coordinator, Dec 11, 2026).
- Q: Should the feed's "All sources" filter list show logos and type-color unread counts like Sources? → A: Yes, the same row look as Sources (coordinator, Dec 11, 2026; FR-017a).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Tell news from newsletters at a glance (Priority: P1)

A reader scrolls the feed. Each unread item carries its type's color: newsletters in coral, news in cobalt. The color shows on the unread side bar and the time above the source label. Nothing else in the app uses a color accent, so the color always means "this kind of item, still unread".

**Why this priority**: This is the core of issue #50 and the reason for the feature: color carries meaning (type) instead of decoration.

**Independent Test**: Load a feed with unread news and unread newsletters in light and dark mode and check that each unread item's bar and time use its type color and that no other control on the screen uses a color.

**Acceptance Scenarios**:

1. **Given** an unread newsletter in the feed, **When** the feed draws it, **Then** its side bar and time are newsletter coral.
2. **Given** an unread news item, **When** the feed draws it, **Then** its side bar and time are news cobalt.
3. **Given** any screen of the app, **When** it draws focus rings, the selected tab or sidebar entry, switches, radio buttons, count badges and notices, **Then** they use ink (black in light, near-white in dark) with a heavier border where the accent used to carry the state, and no color.
4. **Given** e-ink mode, **When** any screen draws, **Then** it is pure black and white, with unread shown by the thick black bar and bold headline as today.

---

### User Story 2 - Read items fade to gray (Priority: P1)

Once a reader has read an item, it loses its type color and its image turns grayscale, so what is left to read stands out.

**Why this priority**: Issue #56; it makes the type colors useful, because only unread items carry them.

**Independent Test**: Mark an item read and check that its bar, time and logo lose color and its image (lead or thumbnail) is drawn in grayscale.

**Acceptance Scenarios**:

1. **Given** an unread news item with an image, **When** the reader opens it and returns, **Then** the item shows no type color and its image and logo are grayscale.
2. **Given** a read item, **When** the reader marks it unread, **Then** its type color and full-color image come back.

---

### User Story 3 - See who an item is from (Priority: P2)

Each feed item shows a small logo beside its source label: the outlet's Bluesky profile picture for news, and a monogram of the sender's initials for newsletters.

**Why this priority**: Issue #49. Helps recognition, but the feed works without it.

**Independent Test**: Load a feed whose outlets have stored profile pictures and check that each news item shows its outlet's picture and each newsletter shows its sender's initials.

**Acceptance Scenarios**:

1. **Given** an outlet whose Bluesky account has a profile picture, **When** the news worker next reads that account, **Then** the picture's address is stored with the account.
2. **Given** a news item from that outlet, **When** the feed draws it, **Then** the outlet's picture shows beside the source label.
3. **Given** an outlet with no stored picture, or a picture that fails to load, **When** the feed draws its item, **Then** it shows the outlet's initials in a monogram instead, with no broken image.
4. **Given** a newsletter from "Money Stuff", **When** the feed draws it, **Then** a monogram with "MS" shows beside the source label.

---

### User Story 4 - Newsletters first on the Sources page (Priority: P2)

On the Sources page, the Newsletters section comes before the Outlets section, and each section is marked with its type color so the page matches the feed.

**Why this priority**: Issue #68; small, and touches the same Sources components as the logos.

**Independent Test**: Open Sources with Gmail connected and check that Newsletters is listed first and that each row shows its logo or monogram.

**Acceptance Scenarios**:

1. **Given** a reader with Gmail connected and outlets, **When** they open Sources, **Then** the Newsletters section is above Outlets.
2. **Given** a reader without Gmail, **When** they open Sources, **Then** the Newsletters section (with its connect prompt) is still above Outlets.
3. **Given** the Sources page, **When** it draws outlet rows and newsletter sender rows, **Then** each row shows the same logo or monogram used in the feed, and unread counts use the row's type color.

### Edge Cases

- An outlet has several Bluesky accounts: the outlet uses the picture of its oldest active account that has one, and falls back to initials if none has one.
- An outlet changes its Bluesky profile picture: the stored address is updated the next time the worker reads that account's profile; old addresses that stop loading fall back to initials.
- Sender or outlet names with one word ("Semafor"), punctuation or emoji: the monogram uses the first letters of up to two words, letters and digits only; one-word names give one letter; a name with no letters gives a generic mail or news glyph.
- Right-to-left names: initials are taken in reading order.
- Reduced color perception: type color is never the only signal; the source label names the outlet, and newsletters keep their "Letter ·" label.
- E-ink: logos are drawn grayscale with a 2px black ring; monograms are black on white.
- Read items in dark mode: grayscale images are dimmed no further than today's read styling, so text contrast still passes.
- The Bluesky CDN is unreachable: logos fall back to initials and the feed still loads.

## Requirements *(mandatory)*

### Functional Requirements

**Accent removal (#50)**

- **FR-001**: The design tokens MUST no longer define an app-wide accent color. Every use of the accent outside feed type colors MUST become ink (light: the ink color; dark: the dark ink color; e-ink: black).
- **FR-002**: Where the accent carried state (selected tab and sidebar entry, switch on, radio selected, count badge, notices and alerts, focus ring), the state MUST stay as visible as today through weight: a heavier border or bar (at least twice the normal border width), a filled ink shape, or bold text. Focus rings MUST stay at least 2px and meet a 3:1 contrast against the ground.
- **FR-003**: Text links that used the accent MUST become ink and underlined.

**Type colors (#50)**

- **FR-004**: The design tokens MUST define one color per item type, each for light and dark: newsletter (coral, base #F96E46 in both modes), news (cobalt, light #2543B8, dark #7F9BFF), and Bluesky post (sage, base #52796F, reserved for the deferred follows feature, shown only if such items exist). In e-ink all three are black.
- **FR-005**: Each type color MUST reach at least 4.5:1 contrast against the ground in its mode when used for text (the unread time), and at least 3:1 when used only for the bar. Where a candidate color fails as text, the token MUST use a darker (light mode) or lighter (dark mode) shade of the same hue for text, and the mockups MUST show the shade used.
- **FR-006**: Unread feed items MUST show their type color on the side bar and the time. The headline stays ink and bold.
- **FR-007**: Outside the feed, type colors MAY be used only where they tell news from newsletters: the Sources page section headings, the unread counts on Sources rows and the unread counts in the feed's source filter list. No other control uses them.

**Read items (#56)**

- **FR-008**: Read feed items MUST show no type color: the bar is transparent, the time uses the meta color, as today.
- **FR-009**: Images of read items (lead image, thumbnail, outlet logo) MUST be drawn in grayscale. Marking an item unread MUST restore full color.

**Logos (#49)**

- **FR-010**: The shared contract MUST add an optional, nullable profile picture address to an outlet's Bluesky account (source account), with its schema version raised, generated types regenerated, fixtures and a migration with database tests.
- **FR-011**: The news worker MUST store the account's current profile picture address when it reads the account's profile, and update it when it changes. A missing picture MUST be stored as none. The worker MUST NOT download or store the image itself (pictures load from Bluesky's CDN).
- **FR-012**: The feed and Sources page MUST show the outlet's picture as a small round logo beside the source label (about the source label's line height on phones, no larger than 1.25rem in the feed). The logo is decorative (empty alternative text), since the source label names the outlet.
- **FR-013**: When an outlet has no picture, or it fails to load, the logo MUST fall back to a monogram of the outlet's initials.
- **FR-014**: Newsletters MUST show a monogram of the sender's initials (up to two letters from the sender's display name, following the edge-case rules), in the same size and shape as outlet logos.
- **FR-015**: Monograms MUST be ink-on-tint for unread items (tinted with the item's type color in light and dark), gray for read items, and black-on-white with a black ring in e-ink. Monogram text MUST meet 4.5:1 contrast.

**Sources page (#68)**

- **FR-016**: The Sources page MUST list the Newsletters section above the Outlets section for every reader.
- **FR-017**: Outlet rows and newsletter sender rows on the Sources page MUST show the same logo or monogram as the feed.
- **FR-017a**: The feed's source filter list ("All sources") MUST show each source's logo or monogram and color its unread count with the source's type color, matching the Sources rows, with newsletters listed before outlets as on Sources.

**All modes**

- **FR-018**: Every change MUST work in light, dark (true black ground) and e-ink, at phone and desktop widths, and pass the Snug layout check, axe and the visual QA review.
- **FR-019**: Mockups of the feed (unread and read items, news and newsletters), the Sources page and the changed controls (tabs, sidebar, switches, radio rows, badges, notices, focus) MUST be approved by Chris before UI code is written.

### Key Entities

- **Item type color**: one color per item type (news, newsletter, Bluesky post), per mode, used only to mark unread items and to label news versus newsletters on the Sources page.
- **Source account (outlet's Bluesky account)**: gains an optional profile picture address, kept current by the news worker.
- **Logo**: what draws beside a source label: the outlet's picture, or a monogram of initials for newsletters and outlets without a picture.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: On every screen, no element uses a color other than the item type colors, ink, meta, line and ground; a token check finds no remaining use of the old accent.
- **SC-002**: In a feed of mixed unread items, a reader can say which items are newsletters and which are news from color alone, for 100% of items in light and dark mode (checked in the visual QA review).
- **SC-003**: 100% of read items show no type color and grayscale images; 100% of unread items show their type color.
- **SC-004**: Every outlet in the dev catalogue whose Bluesky account has a profile picture shows it within one worker run (10 minutes) after the change is deployed.
- **SC-005**: No feed item ever shows a broken image icon for a logo; every missing or failing logo shows initials.
- **SC-006**: All type color and ink combinations used for text meet 4.5:1 contrast, and bars and focus rings meet 3:1, in light and dark mode (checked by the token contrast test).

## Assumptions

- Bluesky post items (the third type, sage) are not ingested today; the sage tokens are defined but will rarely show until the follows feature ships.
- The news color is used for all news outlets; outlets do not get their own colors.
- Logos are circles for outlets (Bluesky pictures are round in Bluesky) and the same circle for monograms, so rows line up.
- The Bluesky CDN serves profile pictures to any client without sign-in, as it does for the post images the feed already shows.
- The Load images notice in newsletters and other notices keep their bar, in ink instead of cobalt.
- Feature A (spec 034, feed quick fixes, PR 70) merges first; this feature merges main in before implementation because both touch the feed and the source filter list.
- No backward-compatibility work: existing outlet accounts get their picture on the worker's next run.
