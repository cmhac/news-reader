# UI contract: Show in feed search

| Element | Role / name | Rules |
| --- | --- | --- |
| Search wrapper | `role="search"` | On the heading row after the "Show in feed" label; wraps below it when narrow |
| Input | `searchbox`, name "Search sources", placeholder "Search sources" | Empty on open; focused on open on computers only |
| Clear button | `button`, name "Clear search" | Shown only with text; clears and refocuses the input |
| List | `listbox` labelled "Show in feed" | "All sources" option always first; then matching sources; matched text in `<strong>` |
| Match line | `role="status"` | While searching: "N sources match “text”" / "1 source matches “text”" |
| No match | inside the status region | "No sources match “text”" plus a "Clear search" button |
| Show hidden items | `switch` | Unchanged, always last |

Keys: Escape in the input with text clears it (panel stays open); Escape otherwise closes the panel. Tab order: input, clear button, options, switch.
