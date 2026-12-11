# Research: Feed never scrolls sideways

## R1: What makes the feed wider than its column

- **Finding**: On Dec 11, 2026 the dev database held newsletter previews whose longest unbroken run was 132, 101 and 77 characters (all links). Replacing one card's preview with such text in the stubbed feed widened `.nr-feed__scroll` from 416 to 852 px (desktop) and 412 to 852 px (phone). The card's headline (`.nr-feed-item__headline`) and source label (`.nr-source`) already use `overflow-wrap: anywhere`; the preview (`.nr-feed-item__dek`), link card host and title, and time do not.
- **Decision**: add `overflow-wrap: anywhere` to every remaining text part of the card.
- **Rationale**: `anywhere` (unlike `break-word`) also lowers the element's min-content width, so a long run cannot set the width of a flex or grid ancestor, and it only breaks inside a word when the word cannot fit on a line of its own. Ordinary text wraps exactly as before.
- **Alternatives rejected**: `overflow-x: hidden` on the scroller (hides the overflowing text; forbidden by the spec and CLAUDE.md); `word-break: break-all` (breaks ordinary words mid-word too); truncating previews in the data layer (loses text, and the card must be safe whatever the data is).

## R2: min-width audit of the feed's flex children (coordinator request)

- **Finding**: flex items default to `min-width: auto`, i.e. their min-content width. In the card, `.nr-feed-item__row` already gives the headline `min-width: 0`; the thumbnail and logo are fixed size; `.nr-feed-item__body` is a column flex box, where `min-width: auto` does not apply across the axis. The only row-axis flex child without it is the source label beside the logo in `.nr-feed-item__from`. On the feed screen, `.nr-feed__list`, `.nr-feed__aside`, `.nr-app__main` and `.nr-feed__title` already set `min-width: 0`.
- **Decision**: set `min-width: 0` on `.nr-feed-item__from > .nr-source`, in `FeedItem.css`, so the label can always shrink to the column even if a future style changes its wrapping. No feed-screen (`app.css`) change, which keeps clear of spec 043.
- **Alternatives rejected**: a blanket `* { min-width: 0 }` (changes layouts across the app).

## R3: Regression test shape

- **Decision**: a Playwright spec that serves, through `stubSupabase({ feed })`, the sample feed plus a news item, a newsletter and a Bluesky post whose title, description, source name, link-card host and link-card title are each a 150-character unbroken string, then asserts `scrollWidth === clientWidth` for `.nr-feed__scroll`, that every card's right edge stays inside the scroller, and that axe finds no violations. It runs in the existing `desktop` and `phone` projects for each of light, dark and e-ink.
- **Rationale**: the stubbed sample data has no long runs, which is why the existing suites never caught this.
