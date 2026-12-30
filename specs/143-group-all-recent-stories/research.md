# Research: Story grouping checks every recent article

## R1. How to read more than 1,000 rows

- **Decision**: page by item ID (`order=item_id.asc`, `item_id=gt.<last>`), and stop at the first empty page.
- **Rationale**: PostgREST applies filters, order and limit to functions that return a table, so the existing function needs no change. Paging by ID can't skip or repeat a stored article when another is added during the read, which paging by offset can. Stopping at an empty page, not a short one, stays correct if the project's limit is ever set below the page size. It costs one small extra request.
- **Alternatives**: raising the project's limit (it protects every other request, and the same bug returns at the new limit); offset paging (can skip or repeat); matching inside the database with pgvector (less data to download, but a new extension, a migration and a second copy of the grouping rules).

## R2. How far back to read

- **Decision**: from 48 hours before the oldest new article or section in the run.
- **Rationale**: two articles more than 48 hours apart never group, and a group's members are never older than its first article, which must be within 48 hours of the new one. At today's volume this is about 2,000 articles instead of 3,420. A run with an old article reads further back, which the fixed 96 hours missed. Vectors are kept for 7 days, so that is the most a run can read.
- **Alternatives**: keeping 96 hours (nearly twice the data, and misses matches for articles added late).

## R3. When a read fails

- **Decision**: read the list before saving labels.
- **Rationale**: an article leaves the queue when its label is saved. With the read first, a failed run leaves its articles in the queue and the next run tries again. Newsletter sections are saved earlier, but that save replaces the old rows, so repeating it is safe.
- **Remaining gap**: the second read, for newsletter matches, needs the new groups' real IDs, so it stays after the save. If it fails, that run's newsletter matches are lost, as today, and the run is reported.

## R4. Other lists the worker reads

The work queue asks for up to 2,000 items and gets at most 1,000; the rest stay queued for the next run, so nothing is lost. Vectors for trends are read 100 at a time.
