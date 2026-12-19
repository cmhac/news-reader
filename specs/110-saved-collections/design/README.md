# Spec 110 mockups: saved collections

Mockups page: https://claude.ai/artifact/9g84arBoa7guzBnzovWhDJ

**How these were made (rule from issue #191):** every board is a screenshot of the current app on branch `110-saved-collections` (spec 108's head 14f1a9c, so news articles can be saved), `pnpm dev:web` with demo data, `?demo=1&mode=light|dark|eink`. Two news articles are saved through the real card menu first, so Saved mixes news and newsletters. Only the new pieces are added to the live page: the list of collections, the All and collection pages' back and ⋯ controls, the Add to collection picker, the New collection form, the new menu rows (outlined), the collection menu, the delete confirm, the empty collection and Add saved items. The bottom message after Save reuses the app's existing undo bar. Scripts: project files `design-110/shoot110.cjs` (screens), `design-110/boards110.py` and `design-110/render-boards.cjs` (boards). PNGs at 2x in `png/`. Collection names, counts and covers are samples.

Current screens checked: Saved (spec 100, 105, 108), the feed card menu, the bottom sheet and confirm dialogs (Stop following), the undo bar, the one-source feed's back button, the empty state, E-reader paging.

| Screen | Image | What changed | Open questions |
| --- | --- | --- | --- |
| Saved and its collections on phones: list of collections, All, a collection, an empty collection | `png/Collections-phone-light.png`, `png/Collections-phone-dark.png`, `png/Collections-phone-eink.png` | Saved is a list: All first (fixed), named collections most recently added-to first, New collection last; each row has a cover, name, count. All and collections open as feed-card lists with a back button; named ones have a ⋯ | None |
| Saving and adding to a collection | `png/Filing-phone-light.png`, `png/Filing-phone-dark.png`, `png/Filing-phone-eink.png` | "Saved · Add to collection" bottom message; Add to collection picker with ticks and New collection; name form with the name-taken error; "Added to …" message | None |
| Removing, renaming and deleting | `png/Tidying-phone-light.png`, `png/Tidying-phone-dark.png`, `png/Tidying-phone-eink.png` | Card menu gains Add to collection… and Remove from <name>; collection ⋯ with Add saved items, Rename, Delete collection; delete confirm says items stay in All; pick several saved items to add | None |
| On a computer | `png/Desktop-light.png`, `png/Desktop-dark.png`, `png/Desktop-eink.png` | The list of collections in the feed's column; a collection with a newsletter open beside it | None |

Status: waiting for Chris's approval (Dec 19 2026).
