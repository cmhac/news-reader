# Research

## R1 How a renamed trend gets its own row

- **Decision**: replace the unique key on `trends.key` with a unique `(key, name)`, plus a unique index on `key` where `ended_at is null`. A read ends any live row of that key with another name, then inserts or continues the row with this name.
- **Rationale**: 9 of 102 trends were renamed in about 4 hours. A name that comes back continues its row, so a trend that flips between two names makes two rows and not many.
- **Alternatives considered**: a new row for every rename (many rows for one flipping trend); changing the old row's key (loses which Bluesky trend it was).

## R2 What counts as current coverage

- **Decision**: outlets with a matching article whose feed time is in the last 24 hours. `trends.outlets` keeps that number, worked out at every read and every match.
- **Rationale**: live trends get old. On Dec 30, 17 of 25 live trends on dev had been live for more than 12 hours. Of the 9 with a card, 8 had 3 or more outlets within 24 hours, but only 4 within 12.
- **Alternatives considered**: 3 days, the age limit for new articles (a card in Latest could be all two-day-old news); 12 hours (would drop cards about this morning's news); only the articles in the latest read (cards come and go, the problem this fixes).

## R3 Matching with more articles

- **Decision**: leave the topics worker as it is. It matches all of a live trend's articles again when new ones arrive.
- **Rationale**: the core is the group with the most outlets, so more articles make it steadier. An article can still change between matching and not while the trend is live. It stays in the trend either way, and nothing changes after the end.
- **Alternatives considered**: never undoing a match (an early mistake with 2 articles would mix two stories for good).

## R4 Speed

- **Measured**: `feed_trends()` on a local database with 25 live trends of 100 articles each took 28 to 31 ms before the migration and 31 to 34 ms after it (3 runs each, warm). SC-004 holds.
