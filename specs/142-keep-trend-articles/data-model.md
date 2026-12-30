# Data model

## trends

| Field | Change |
| --- | --- |
| `key`, `name` | Unique together. `key` alone is unique only among trends that haven't ended |
| `named_at` | When this name was first seen. Never changes |
| `outlets` | Outlets with a matching article from the last 24 hours, at the last read or match |

States: live → ended (off the list twice, unread for an hour, or renamed) → live again (the same key and name are read again).

## trend_items

A row is added when a read finds the article. It goes only when its article or trend is deleted.
