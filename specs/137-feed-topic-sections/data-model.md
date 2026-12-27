# Data model: topic sections in the feed

Nothing is stored. These live in memory.

## Layout

| Field | Meaning |
| --- | --- |
| `at` | When it was worked out. The 24 hours count back from here |
| `latest` | Ids of the first 5 items |
| `sections` | In order: `topic`, `busy`, `letters` (pinned newsletter ids), `items` (story ids) |
| `more` | Ids in More stories |

Rules:

- An id is in at most one of `latest`, `sections[].items`, `more`. Pinned newsletters are only in `sections[].letters`.
- Dated newsletters (read, or not among those pinned) count as items, as in today's feed.
- `sections` has at most 10 topics.
- A section's `items` holds all its items. Only the first 5 are drawn, and the rest are the number in "N more in Topic".

## Group (what is drawn)

| Field | Meaning |
| --- | --- |
| `key` | `letters`, `latest`, `topic:<id>`, `more`, `earlier`, or `all` when topics can't load |
| `name` | Heading and tab, null for `all` |
| `lines` | One-line newsletters, only in `letters` |
| `rows` | Cards, the first with a picture being the lead |
| `rest` | How many more the topic's own feed has |
| `days` | Whether day headings are shown (`earlier`, `all`) |

A group with nothing in it is dropped.

## Made

A layout and what it was worked out from. When one of the last three no longer matches the feed, the layout is worked out again.

| Field | Meaning |
| --- | --- |
| `id` | A new number each time |
| `layout` | Null when topics can't load or took too long |
| `openings` | Which opening of the feed it is for |
| `load` | Which load the rows came from |
| `outlets` | The outlets followed |
