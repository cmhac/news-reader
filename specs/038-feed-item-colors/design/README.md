# Design: feed item colors and logos (spec 038)

Design canvas (Kinds tokens, no app accent): https://claude.ai/artifact/Gfrqa9A9xaYXftx4w1r6YV
Generator: `/mnt/project-files/design-038/gen038.py` (project files), rendered with `render.js` at 2x into `png/`.

Outlet logos in the mockups are sketches (a colored circle with a letter) standing in for each outlet's
Bluesky profile picture; headlines are placeholders.

| Board | Image | What it shows | Open questions |
| --- | --- | --- | --- |
| News colour options | `png/Main.png` | Four candidate news colors (A coral #F96E46, B sage #52796F, C raspberry #C2185B, D amber #B7791F) next to newsletter cobalt, light and dark, with bar and text shades and their contrast | Which news color (FR-004) |
| Feed, light | `png/Feed-light.png` | Phone feed for options A to D: unread items carry their type color on the bar and time; read items lose color, pictures and logos go gray; newsletters show sender initials | |
| Feed, dark | `png/Feed-dark.png` | Same in dark (true black) | |
| Feed, e-ink | `png/Feed-eink.png` | Phone and desktop feed in e-ink: black and white, gray logos with a 2px ring | |
| Sources (light, dark, e-ink) | `png/Sources-*.png` | Newsletters listed above Outlets (#68), type-color section markers and unread counts, logos and monograms on every row, ink switches and badge | |
| Desktop and controls (light, dark, e-ink) | `png/Desktop-*.png` | Desktop feed with ink sidebar selection, and every control that used cobalt (tabs, switch, radio, badge, notice, new-items pill, focus ring) now ink with heavier weight | |

Text shades: where a candidate is too light (light mode) or too dark (dark mode) for 4.5:1 text, the unread
time uses a deeper or lighter shade of the same hue; the bar uses a shade that reaches 3:1. The exact
values are printed on the options board.
