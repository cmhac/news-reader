# UI contract: Saved collections

Matches the approved mockups in [../design/](../design/).

## Saved (`/saved`)
- Title "Saved"; meta "N saved items · M collections" (M counts All).
- List (nav "Collections"): All first ("N items · everything you save"), named collections by most recent addition ("N items", "1 item"), then "New collection" ("Group saved items your way"). Each row: 64 px cover (newest item's image, else the sender or outlet logo; All: up to 4 newest in a 2×2 grid; New: dashed square with +), name in the serif, count, chevron. Tapping opens the collection; New collection opens the name sheet, then the new, empty collection.
- Loading: skeleton; error: retry; nothing saved and no collections: the existing "Nothing saved yet" state above the New collection row.

## A collection (`/saved/all`, `/saved/c/:id`)
- Back button "Back to saved", title (All or the name), meta "N saved items · most recently saved first" (All) or "N items · most recently added first" / "No items yet" (named), ⋯ "Collection actions" (named only).
- Cards as on Saved (spec 100, 105, 108), paging and E-reader page turns unchanged. Letters open at `…/letter/:id`; the reading view's back link names the collection.
- Empty named collection: icon, "Nothing in <name> yet", body "Add items you already saved, or choose Add to collection from any card’s ⋯ menu.", button "Add saved items".
- Collection ⋯ sheet (title = name): Add saved items, Rename, Delete collection.
- Delete confirm (alertdialog): "Delete <name>?", "The collection goes away. Its N items stay saved in All.", buttons "Delete collection", "Cancel" (focused).
- Add saved items: title "Add to <name>", meta "Choose from All", every All card with a checkbox (items already in it start ticked and disabled), bottom bar Cancel, "N chosen", "Add N items" (disabled at 0).

## Card ⋯ menu
- Every saveable card (feed, All, collections, reading view ⋯): "Add to collection…" after Save/Unsave.
- Inside a named collection: "Remove from <name>" → leaves, status "Removed from <name>."
- Unsave anywhere: status "Removed from Saved." or "Removed from Saved and N collections." (one: "and 1 collection").

## Add to collection sheet
- Title "Add to collection", text "Everything saved stays in All. Tick every collection this belongs in.", one row per named collection (cover, name, count, checkbox: a labelled native checkbox inside the dialog), "New collection" row, "Done".
- Ticking adds at once (saves the item if needed); unticking removes from that collection only. Failure: tick returns, text "Couldn’t change the collection. Check your connection and try again."
- No collections yet: the text says "Make your first collection." above New collection.

## Name sheet (New collection / Rename collection)
- Field "Name" (max 40), hint "Up to 40 characters. Only you can see your collections.", buttons Create / Save name and Cancel. Empty → Create disabled. Taken (or "All") → "You already have a collection called <name>."

## Bars (`nr-undo` look, role=status, 6 s)
- After any save: "Saved" + "Add to collection". After filing into one collection from the bar or picker: "Added to <name>" + "Open".
