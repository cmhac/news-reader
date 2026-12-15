# Data Model: Back from a source returns to the previous page

No stored data changes. One in-memory shape rides on router location state:

| Field | Type | Meaning |
|-------|------|---------|
| `from` | `'/sources'` or `'/sources/discover'` | The page the back button returns to. Any other value is ignored. |
| `steps` | integer, 1 or more | History entries between that page and the current feed entry. |

Rules: read defensively (wrong shapes mean no origin); `steps` grows by one for each pushed navigation inside the one-source feed (opening a letter, returning to the list); a menu choice drops it.
