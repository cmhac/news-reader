# Spec 100 mockups: saved newsletters

Design canvas: https://claude.ai/artifact/WtTQY2wD8UPviKagQqjLgQ

Generator: project file `design-100/gen100.py` (reuses the spec 057 and spec 092 generators). PNG exports at 2x in `png/`. Kinds design system tokens (`packages/ui`). Names, subjects and counts are samples.

| Screen | Image | What changed | Open questions |
| --- | --- | --- | --- |
| Reading view on phones: bookmark beside ⋯ (not saved, saved, save failed), feed card menu with Save, Stop following confirm with saved newsletters kept | `png/Reading-light.png`, `png/Reading-dark.png`, `png/Reading-eink.png` | New bookmark button (44 px) left of ⋯, outlined or filled; Save/Unsave in newsletter card menus; confirm says saved newsletters stay | None |
| Saved page on phones: new tab order, list, Unsave from card menu, empty state, administrator tabs | `png/Saved-phone-light.png`, `png/Saved-phone-dark.png`, `png/Saved-phone-eink.png` | Tabs Feed, Sources, Saved, Settings (Admin last); Saved list most recently saved first; empty state | None |
| Saved on a computer: sidebar with Saved, Saved list, open newsletter with filled bookmark | `png/Saved-desktop-light.png`, `png/Saved-desktop-dark.png`, `png/Saved-desktop-eink.png` | Sidebar order; Saved list in the feed column; reading pane toolbar with bookmark | None |

Status: waiting for Chris's approval (Dec 18 2026).
