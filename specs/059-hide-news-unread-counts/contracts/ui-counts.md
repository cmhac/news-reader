# UI contract: unread counts (spec 059)

| Place | Whole feed | Outlet's feed | Newsletter's feed |
| --- | --- | --- | --- |
| Feed header meta | "N unread newsletters · updated T" ("1 unread newsletter"); "Updated T" when 0 | "Updated T" | "N unread · updated T" |
| Mark all read question | "Mark everything as read?" | "Mark everything as read?" | "Mark N items as read?" |
| Mark all read button | "Mark all read" | "Mark all read" | "Mark N read" |
| Undo bar | "Marked read" | "Marked read" | "N items marked read" |
| Mark all read enabled | anything unread in the view, stories included | same | same |

| Place | Outlet / Bluesky row | Newsletter row | All sources |
| --- | --- | --- | --- |
| Sources panel (feed) | no count | "N unread" (type colour when > 0) | "N unread newsletters", nothing when 0 |
| Sources page | no count | "N unread" | n/a |

Landing page example caption: no count. Unchanged: feed item unread look and its "Unread" screen-reader label, Mark read / Mark unread, "Unread newsletters" pinned group, "↑ N new" pill, Sources nav badge (senders waiting).
