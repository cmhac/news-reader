# Contract: screens

Approved mockups: [design/README.md](../design/README.md) (final artifact, Dec 22). Names below are what readers see.

## Topic bar (`topics/TopicBar.tsx`)

- Shown on the main feed only, when the shown model has at least one labelled item in the reader's last 7 days.
- Row: `All` (selected by default) then top-level topics by count, each "Name count". Horizontal scroll; the selected tab scrolls into view.
- After a pick with narrower topics: `‹` back, `All <topic>` (selected), narrower topics and facets with counts. Picking a narrower topic again or `All <topic>` widens (US2).
- Phones: fixed above the bottom tabs, at the tab bar's measured top; the feed's scroll area gains the bar's height as bottom padding. Computers (`useWide`): tab row under the feed header. E-reader: above the Newer/Older pager, e-ink styles, page resets to 1 on change.
- The feed header line names the topic and its count while filtered.
- Accessibility: `role="tablist"`, each tab `role="tab"` with `aria-selected`; back control labelled "All topics"; counts read as "Sport, 12 items".

## Item ⋯ menu (`pages/ItemMenu.tsx`)

- `Wrong topic…` on every labelled card and in the letter's ⋯ menu.
- `Not the same story` on a lead card and on each item in an open fold.

## Wrong topic sheet (`topics/WrongTopicSheet.tsx`)

- Lists the item's current topics as reader-name paths ("Sport › Football"), a search field over reader names, a browsable tree, and `None of these fit`.
- Picking applies at once and closes; an Undo toast ("Topic changed to Food · Undo") stays 6 seconds and sits above the topic bar.

## Story fold (`feed/StoryFold.tsx`)

- Under a lead card: "Same story from N more outlets" (+ " · 1 newsletter" when the reader has a matching section). Tap opens a list of outlet, time and headline; each row opens its article like a card; a newsletter row opens the letter at that section.
- After `Not the same story`: the item reappears as its own card at its own position; Undo toast.

## Admin › Topics (`pages/admin/TopicsTab.tsx`)

- Switch: "Labels shown: Heavy | Distilled" (segmented control), with "Changes what every dev reader sees on next load."
- Per model: items labelled, last run time. "Wrong topic reports, last 7 days: N".
- Admins only (existing `RequireAdmin`).

## Privacy page

One line: "Topic names come from IPTC Media Topics, licensed CC BY 4.0." with a link.
