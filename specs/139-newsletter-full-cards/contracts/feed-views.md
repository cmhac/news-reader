# The feed's views

| Address | Parts |
| --- | --- |
| `/feed` | Newsletters, then Articles: Latest, topics, More articles, Earlier |
| `/feed?topic=CODE` | Newsletters, then Articles by day |
| `/feed?show=newsletters` | Unread newsletters, then the rest by day |
| `/feed?show=newsletters&topic=CODE` | The same, for one topic |
| `/feed?source=ID`, `/feed?sender=ID` | As today |

## Newsletters

1. Cards: the pinned group of today, in its order. The first with a picture is large.
2. Earlier: the next 4 in the feed's order that aren't cards.
3. All newsletters: only when there is a fifth.

## Heading note

| Cards | Earlier | Note |
| --- | --- | --- |
| n unread | any | "n unread" |
| none unread | a row is unread | none |
| none unread | none unread | "All read" |

Hidden newsletters that are shown don't count as unread.
