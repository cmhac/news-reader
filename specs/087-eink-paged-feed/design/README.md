# Spec 087 mockups: E-ink reading, page turns and heavier lines

Design canvas (all boards): https://claude.ai/artifact/HocSQ7LnQeqWAnvMwZQwQe
Screens are the real client in demo mode (`?demo=reader`), changed in the page by `design-087/mock087.cjs` (project files) to show each option; `design-087/canvas087.py` builds the canvas. PNG exports at 2x in `png/`. E-ink screens are drawn in plain black and white (Light in greyscale, as a Boox shows it). Names and headlines are the demo samples.

| Board | Images | What it shows |
| --- | --- | --- |
| Heavier lines (not chosen) | `png/L-light-now.png`, `png/L-light-heavier.png`, `png/L-dark-now.png`, `png/L-dark-heavier.png`, `png/L-eink-now.png` | Light and Dark today and with E-ink's bolder lines: 2 px dividers and borders, 4 px unread bar, ink-coloured lines in Light, mid grey in Dark. |
| Option A · Ask once, then a Reading switch (not chosen) | `png/A1-first-launch-ask.png` … `png/A5-phone-light-pages.png` | No E-ink display mode. Settings gets "Reading on this device: Scroll or Turn pages". First launch on an e-reader asks once. Turn pages shows whole items with a page bar (Newer, Page N, Older); edge taps and swipes also turn pages. Works on phones too. |
| **Option B · E-reader display mode, on by itself (chosen)** | `png/B1-first-launch-auto.png`, `png/B2-page-2.png`, `png/B3-settings.png` | E-ink stays as one mode, renamed E-reader, black and white and always paged. Switched on by itself on an e-reader, with Undo. Light and Dark stay as they are. E-reader can be picked on any device. Since Dec 15 these are screens from the built app. |
| **Newsletter pages (Option B, added Dec 15)** | `png/N1-letter-page-1.png`, `png/N2-letter-page-2.png`, `png/N3-letter-page-3.png` | A newsletter in E-reader laid out as book pages (Previous, Page k of N, Next / Back to feed). Breaks never cut a line or picture, headings stay with their text, tables and pictures shrink to the page. Prototyped on the real letter view with `design-087/mockletter087.cjs` and a sample newsletter written for the mockup (`design-087/sample-letter.html`); since Dec 15 the PNGs are screens from the built app with the same sample. |
| Option C · Turn pages on by itself, with a note (not chosen) | `png/C1-first-launch-note.png`, `png/C2-page-2.png`, `png/C3-settings.png` | Settings as A. On an e-reader, page turns switch on without asking; a note on the feed says why, with Change. |

Chris picked Option B on Dec 15 2026: keep a separate e-reader mode; no heavier lines in Light and Dark. Spec approved Dec 15 with newsletters also turning pages (pages split smartly).
