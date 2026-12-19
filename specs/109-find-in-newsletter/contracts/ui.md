# UI contract: Find in a newsletter

**Menu**: the reader's ⋯ menu (`ActionMenu`) gets "Find" as its first item (search icon), shown only when the letter's HTML has loaded.

**Bar** (`FindBar`, `role="search"`), under the reader's top bar:

| Part | Name / text |
| --- | --- |
| Text box | accessible name "Find", placeholder "Find", `type="search"`, focused on open |
| Count | "N of M", "No matches", empty when the box is empty; `aria-live="polite"` |
| Previous | "Previous match", disabled with no matches |
| Next | "Next match", disabled with no matches |
| Close | "Close find" |

**Keys**: Enter next, Shift+Enter previous, Escape close (focus in the box). Ctrl/Cmd+F opens or refocuses (and selects the text) only while a newsletter is open on a computer.

**Frame marks**: `<mark class="nr-find">` for each match piece, `nr-find--current` on the current match's pieces; all removed on close. Nothing else in the frame changes.

**Not in scope**: whole-word, regex, accent folding, find in the feed, news articles, or the public shared page.
