# Data model: Find in a newsletter

No stored data and no contract change. The only entity is in memory while the bar is open.

**Search** (React state in `Letter`, per open newsletter)

| Field | Type | Notes |
| --- | --- | --- |
| `open` | boolean | the bar is shown |
| `query` | string | what the reader typed; trimmed for matching |
| `index` | number | 1-based current match; 0 when there are no matches |
| `total` | number | matches in the frame's visible text; derived, not stored |

Rules: reset to closed and empty when the newsletter changes or the reader leaves; kept across frame rebuilds (text size, mode, images) while open; never saved or sent.
