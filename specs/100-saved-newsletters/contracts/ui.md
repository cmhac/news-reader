# UI contract: Saved newsletters

Matches the approved mockups in [../design/](../design/).

## Reading view (LetterFrame)

- A bookmark button sits directly left of ⋯ in the bar, same size and style as ⋯ (`nr-action-menu__button`). Accessible name "Save", `aria-pressed` true when saved. Outline ribbon when not saved, filled ribbon when saved.
- Tap: the look changes at once; on failure it returns and an alert under the bar says "Couldn’t save. Check your connection and try again."
- Opened from Saved: the desktop back link reads "Saved" and the phone back button is named "Back to saved".
- Kept newsletter (sender no longer followed), tapping the filled bookmark: dialog "Delete this newsletter?" with "You no longer follow {name}, so this newsletter will be deleted." Buttons Cancel (focused) and Unsave. Unsave deletes it and returns to Saved with "Newsletter deleted."
- Stop following is not offered for a kept newsletter.

## Card ⋯ menu (ItemMenu)

- Newsletters only: after Open, "Save" (outline ribbon) or "Unsave" (ribbon with a cross). News has no Save item.

## Stop following confirmation

- Body: "Its other newsletters will be removed from News reader, and new ones will not be stored. Your Gmail is not changed. You can follow it again from Review newsletters on Sources."
- When the reader saved any of its newsletters, an extra line with the outline ribbon: "The N newsletters you saved stay on your Saved page." ("The newsletter you saved stays on your Saved page." for one).

## Navigation

- Places in order Feed, Sources, Saved, Settings, then Admin for administrators; Saved uses the ribbon icon and label "Saved"; no badge. Route `/saved`.

## Saved page

- Title "Saved"; meta line "N saved newsletters · most recently saved first" (N from the loaded list; "1 saved newsletter").
- Feed newsletter cards, most recently saved first, no day headings, no pinned group, no Sources button, no pull to refresh; "Show older items" and loading as the end comes into view; "That is everything." at the end.
- Empty: ribbon icon, title "Nothing saved yet", body "While reading a newsletter, tap the bookmark next to ⋯ to keep it here. You can also choose Save from a newsletter's menu in the feed."
- Card menu: Mark read/unread, Open, Unsave, Share. Unsaving takes the card out of the list with the status "Removed from Saved." (kept ones confirm first, as above).
- Opening a card opens `/saved/letter/:id`; back returns to Saved where the reader left it. Desktop shows the letter beside the list.
- E-reader: whole-card pages with the page bar ("Newer"/"Older").
