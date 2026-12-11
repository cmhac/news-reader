# Contract: senders screen states (changes from spec 025)

Route `/sources/senders?group=<waiting|approved|rejected>&q=<text>`; both parameters optional.

| State | Shows |
| ----- | ----- |
| Any group, any row | name, address, meta line; no detection badge; "Open in Gmail" (accessible name "Open in Gmail for <name>") with an external-link icon, opening `mailLink().url` |
| Search box | above the tabs, below the intro: `role="search"` wrapper, `<input type="search">` labelled "Search senders", placeholder "Search senders by name or address"; a Clear button ("Clear search") while it has text |
| Searching, matches in this group | tab counts = matches; the first match in each name and address bold and underlined; list head "N matches for “q”" (1 match); Waiting hides "Reject all waiting" |
| Searching, none here, some elsewhere | "No <waiting/approved/rejected> sender matches “q”." plus "N matches in <Group>" and a "Show <Group>" button per group with matches |
| Searching, none anywhere | "No sender matches “q”." with "Search looks at sender names and addresses in Waiting, Approved and Rejected." and a Clear search button |
| Not connected, loading, error, empty group without search | as spec 025 (search box hidden when not connected, loading or error) |
