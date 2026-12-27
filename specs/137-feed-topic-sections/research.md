# Research: topic sections in the feed

## R1. Group in the app or in the database

- **Decision**: In the app.
- **Rationale**: Every input is already there: rows with their topic codes, followed topics and the bar's picks. The order must stay fixed while the feed is open, which is state of the screen. It also keeps the pull request free of a migration.
- **Alternatives considered**: A database function that returns sections. It would need a second way to page, and arrivals and hides would still be handled in the app.

## R2. Loading 24 hours

- **Decision**: The main feed's first request asks for 150 rows instead of 30, and asks again until the last row's ranking time is more than 24 hours old.
- **Rationale**: A row's ranking time is never earlier than its feed time (spec 093), so once ranking time passes 24 hours, no newer item is left. One larger request is faster than four of 30. The 2-minute check already reads down to the last loaded row, and uses the same size.
- **Measured** (SC-005): from the last script loaded to the first card on screen, on a phone-sized screen with the processor slowed 4 times and sample rows, the middle of 5 runs was 1.2 seconds with 30 rows in the day and 1.6 with 150. That is a third of a second more, inside the half second allowed. The larger answer adds about 100 KB before compression.
- **Alternatives considered**: One request per topic (up to 10 requests, and a story in two topics comes twice).

## R3. Followed topics with nothing new

- **Decision**: Only for followed topics with no section after grouping, one request each for that topic's newest rows, side by side. Rows older than 7 days, folded, in Latest or newsletters are dropped, and the first 3 are kept.
- **Rationale**: Usually 0 or 1 request. The topic feed already has this query.

## R4. A newsletter's topic

- **Decision**: Read the weights of each pinned newsletter's sections from `item_section_topics` and add them up for each of the bar's topics. The heaviest wins, and a tie goes to a followed topic. If that fails, the newsletter's own codes decide, like a story's.
- **Rationale**: `topics` on the row lists codes without how much of the issue each covers.

## R5. Keeping the order while reading

- **Decision**: The layout stores ids, not rows. It is worked out again only when the bar's store opens (app start, or 30 minutes away, spec 121), when the reader refreshes, or when the reader changes which outlets they follow. The main feed's rows, layout and place are kept in memory while a topic, a source or another screen is open.
- **Rationale**: Today, leaving the feed screen and coming back loads it from scratch, which would reorder it.
- **Outlets**: Without the last rule, following an outlet would put its whole day in Latest.
- **Slow topics**: When the topics take more than 5 seconds, the feed is one list until the next opening. Using them as soon as they came would move everything under the reader.
- **Order of work**: After a check or a refresh the sections are worked out once the new rows have been drawn, not in the same step, because until then the screen still holds the old rows.

## R6. Items that arrive or change after the layout

| Item | Goes to |
| --- | --- |
| News that was posted or found after the layout | The top of Latest |
| News that was folded or hidden until now | Its topic's section or More stories, where it would have been |
| Unread newsletter that is pinned | The list only |
| Newsletter that isn't in a section (read, or not pinned) | More stories, or Earlier when older than 24 hours |
| Anything older | Earlier |
| Item the reader moved with Wrong topic | The new topic's section, else More stories |

## R7. The section being read

- **Decision**: Compare the sections' tops with a line just under the top of the list on each scroll. A tap marks its tab at once and holds it until the movement ends.
- **Alternatives considered**: `IntersectionObserver`. Short sections at the end never cross the line, so the end needs its own rule anyway.

## R8. Jumping in E-reader

- **Decision**: The pager packs pages from the heights it already measures (40 rows at a time) until it reaches the page with the row, so page numbers and Newer stay right.
- **Alternatives considered**: Starting a new page at the row. The page number would be wrong.

## R9. The one-line newsletter row

- **Decision**: A new component in the client, wrapped in the same swipe and menu handling as a card.
- **Rationale**: A newsletter with no topic is only in the list, so the reader must be able to hide it there.
