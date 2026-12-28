# Research: newsletters and articles apart

## R1. Two requests, one list in memory

- **Decision**: A page of the main feed or a topic leaves newsletters out. A second request, sent at the same time, asks for the newest 30 newsletters. Both go into the same list in memory and are split by kind when drawn.
- **Rationale**: Leaving newsletters out after loading would give short pages, and a run of newsletters could leave an empty one. One list means read, hide, Undo, save, Wrong topic and stop following need no second copy.
- **Alternatives considered**: Two lists, each with its own copy of every action. A request for exactly 5 newsletters: the unread cards would have to be known first, which adds a wait to the first screen.
- **When 30 aren't enough**: the unread cards are left out of Earlier, so if fewer than 5 remain and there are more, the next page is loaded.

## R2. Speed

Measured on a local PostgreSQL 16 with this repository's migrations, 100,000 articles, and two readers (1,000 newsletters, and 6 old ones).

| Request | Reader with 1,000 | Reader with 6 |
| --- | --- | --- |
| Newest newsletters, in the feed's order | 62 ms | 25 ms |
| The same inside one topic | 45 ms | 23 ms |
| A day of the main feed as today | 3.7 s first, then as below | 2.0 s |
| A day of articles only | 2.1 s | 2.1 s |

- **Decision**: Order newsletters by ranking time on the server. No index or function is needed.
- **Rationale**: The 3 seconds measured in `093` were for the pinned group, which asks for up to 200 rows matching several conditions. This request takes far less time than the page it runs beside, and leaving newsletters out of that page costs nothing noticeable. The page's own time here is high because the test database has no story statistics; only the comparison matters.

## R3. A feed with only newsletters

- **Decision**: When the first page has no articles at all, the screen shows the newsletters-only feed in place, by day, with no Newsletters or Articles headings. Each check for new items also looks for a first article, and loads the feed again when there is one.
- **Rationale**: FR-004 and FR-014 ask for one list. With 4 rows and a link, a reader who follows no outlets would have a nearly empty feed.

## R4. The All newsletters address

- **Decision**: `/feed?show=newsletters`, with `&topic=` inside a topic. It is a filter, like a topic or a sender, so an opened newsletter returns to it.
- **Back**: the main feed is already kept in memory (`137`). A topic's place is kept too when leaving it through All newsletters.

## R5. Heading levels

- **Decision**: Part headings are level 2, sections level 3 and days level 4. Without part headings, sections stay level 2 and days level 3.
- **Rationale**: FR-003, and no level is skipped in either case.

## R6. What goes away

`letterTopics.ts` and the request for each newsletter's own topics have no use once newsletters aren't in topic sections. The table stays: topics inside a newsletter still use it.
