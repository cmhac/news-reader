# Data model: Show unread counts for newsletters only

No stored data, schema, view, function or contract changes.

The client already receives one `SourceCount` per source (`key`, `kind`: `outlet` | `newsletter` | `bluesky`, `unread`, `total`, `hidden`). This feature only changes which of those numbers are shown:

| Count | Shown? |
| --- | --- |
| `unread` of a `newsletter` row | Yes, as "N unread" |
| Sum of `unread` over not-hidden `newsletter` rows | Yes, as "N unread newsletters" (whole feed header, All sources), nothing when 0 |
| `unread` of an `outlet` or `bluesky` row, or any sum including one | Never shown; used only to enable Mark all read |
