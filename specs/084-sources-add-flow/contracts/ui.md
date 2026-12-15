# UI contract: Sources, Discover, preview

## Routes

| Path | Screen | Back goes to |
| --- | --- | --- |
| `/sources` | Sources: Newsletters, followed outlets, Add new sources | — |
| `/sources/discover` | Discover outlets: search, cards, Request an outlet | `/sources` |
| `/sources/discover/:id` | Outlet preview | `/sources/discover` |
| `/sources/request` | Request an outlet (unchanged); Back returns to where it was opened | previous |

## Sources

- Heading "News outlets" with "N outlets" (N followed). Rows: logo, name, `›`; whole row opens `/feed?source=<id>`.
- Inactive followed outlet: meta line "No new stories".
- Touch: swipe left reveals `Stop following` (button `aria-label="Stop following <name>"`). Pointer: `More for <name>` icon button → menu with `Open its stories`, `Stop following`.
- After stopping: row leaves; Undo bar "<name> is out of your feed." with Undo for 6 s.
- Below the list: button `Add new sources` (plus icon). Empty: text "You don't follow any news outlets yet. Add some to see their stories in your feed." and primary `Add new sources`.
- "Request an outlet" link is no longer on this screen. Admin requests section unchanged.

## Discover

- Title "Discover outlets", back button `Back to Sources`. Search box labelled `Search outlets` (placeholder "Search by name or website").
- Section label "N outlets you don't follow · A to Z" (or "N match “q”").
- Card per outlet: logo, name, domain, button `Follow` (`aria-label="Follow <name>"`) or `Following` (`aria-pressed=true`, `aria-label="Following <name>. Tap to stop following"`), up to two headlines (relative time + headline; each opens the story at the publisher), link `See recent stories` → preview. No stories: "No recent stories yet".
- Following shows status "<name> is in your feed." (no Undo bar: tapping Following again undoes).
- No match: "No outlet matches “q”." plus Request an outlet with hint "Can't find “q”? Ask us to add it." (name pre-filled with q).
- All followed: "You follow every outlet we have." plus Request an outlet.
- Desktop (≥ 900 px content width): cards in two columns.

## Preview

- Back button `Back to Discover`; header logo (48), name, domain; note "Recent stories. Follow to see them in your feed."
- Stories as feed items (read styling off, no menu), opening at the publisher.
- Sticky bottom bar: primary `Follow <name>`, or `Following` (pressed) when followed.

## Client interface changes

- `FeedApi.page(filter, after?, options?)`: `ViewOptions.limit?: number` (default `PAGE_SIZE`).
- `CatalogueApi.chosen(): Promise<Set<string>>`: ids of outlets the reader follows.
