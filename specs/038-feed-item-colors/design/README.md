# Design: feed item colors and logos (spec 038)

Design canvas (Kinds tokens, no app accent): https://claude.ai/artifact/Gfrqa9A9xaYXftx4w1r6YV
Generator: `/mnt/project-files/design-038/gen038.py` (project files), rendered with `render.js` at 2x into `png/`.

Outlet logos in the mockups are sketches (a colored circle with a letter) standing in for each outlet's
Bluesky profile picture; headlines are placeholders.

Chris's pick (Dec 11, 2026): coral #F96E46 for newsletters, cobalt for news. The first round showed four
news colors (coral, sage #52796F, raspberry #C2185B, amber #B7791F) beside newsletter cobalt; Chris chose
coral but swapped it onto newsletters because it draws more attention. Bluesky posts (none ingested today) get sage #52796F (clarify, Dec 11). The boards now show the chosen pair.

| Board | Image | What it shows | Open questions |
| --- | --- | --- | --- |
| Item type colours | `png/Main.png` | Coral newsletters and cobalt news, light and dark, with bar and text shades and their contrast | |
| Feed (light, dark, e-ink) | `png/Feed-*.png` | Phone and desktop feed: unread items carry their type color on the bar and time; read items lose color, pictures and logos go gray; newsletters show sender initials; e-ink stays black and white | |
| Sources (light, dark, e-ink) | `png/Sources-*.png` | Newsletters listed above Outlets (#68), the feed's filter list with the same rows (FR-017a, coordinator's clarify answer), type-color section markers and unread counts, logos and monograms on every row, ink switches and badge | |
| Controls (light, dark, e-ink) | `png/Controls-*.png` | Every control that used cobalt (tabs, sidebar, switch, radio, badge, notice, new-items pill, focus ring) now ink with heavier weight | |

Text shades: where a candidate is too light (light mode) or too dark (dark mode) for 4.5:1 text, the unread
time uses a deeper or lighter shade of the same hue; the bar uses a shade that reaches 3:1. The exact
values are printed on the options board.
