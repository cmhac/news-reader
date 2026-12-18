# Spec 100 mockups: saved newsletters

Design canvas: https://claude.ai/artifact/WtTQY2wD8UPviKagQqjLgQ

**How these were made (rule from issue #191):** every board is a screenshot of the current app on `main` (commit dda1b81, `pnpm dev:web` with demo data, `?demo=1&mode=light|dark|eink`), with only the new pieces added to the live page: the bookmark button, the Save/Unsave menu rows, the Saved tab or sidebar entry, the Saved page's title, list and empty state, and the saved line in the Stop following confirm. Nothing comes from older mockup generators. Scripts: project files `design-100/shoot100.cjs` (screens), `design-100/boards100.py` and `design-100/render-boards.cjs` (boards). PNGs at 2x in `png/`. Names and subjects are demo samples.

Current screens checked: the newsletter reading view (phone bar: back, sender, ⋯; desktop bar: back, ⋯; dark-mode newsletter conversion), the reading view's ⋯ menu and Stop following confirm, the feed card menu (long press, right click), the feed with its banners and pinned group, the phone tab bar and desktop sidebar (Admin for administrators), the standard empty state, and E-reader paging.

| Screen | Image | What changed | Open questions |
| --- | --- | --- | --- |
| Saving on phones: not saved, saved, saving failed, feed card menu with Save, Stop following with saved newsletters kept | `png/Reading-light.png`, `png/Reading-dark.png`, `png/Reading-eink.png` | Bookmark (44 px, same button as ⋯) left of ⋯, outlined or filled; failure uses the reading view's existing alert; Save row after Open in newsletter card menus; confirm adds a line that saved newsletters stay | None |
| Saved page on phones: tab order, list, Unsave in the card menu, empty state | `png/Saved-phone-light.png`, `png/Saved-phone-dark.png`, `png/Saved-phone-eink.png` | Tabs Feed, Sources, Saved, Settings, Admin; Saved list of feed newsletter cards, most recently saved first, no banners, pinned group or Sources filter; empty state | None |
| Saved on a computer | `png/Saved-desktop-light.png`, `png/Saved-desktop-dark.png`, `png/Saved-desktop-eink.png` | Sidebar with Saved; Saved list in the feed column; open newsletter's bar shows the filled bookmark and a back link to Saved | None |

Status: waiting for Chris's approval (Dec 18 2026). Replaced the first version, which was drawn from out-of-date generators.
