# Data model: First big picture as a newsletter's featured picture

No new tables or columns.

- `newsletter_featured_images` (spec 044): rows per letter, `position` 1 to 3. After this feature a letter chosen by the first-big rule has one row; a fallback letter has one to three. The worker deletes a letter's earlier rows before saving a new choice.
- `newsletter_bodies.featured_checked_at`: null means "choose again". The new function resets it for the recent window.

## Constants (worker `featured.py`, client `featured.ts`)

| Name | Value | Used for |
| --- | --- | --- |
| BIG_WIDTH, BIG_HEIGHT | 800, 400 | first-big rule |
| MIN_WIDTH, MIN_HEIGHT | 300, 150 | fallback rule |
| BIG_MAX_WIDE | 2 | first-big rule: no wider than 2:1 |
| MAX_WIDE, MAX_TALL | 3, 2 | fallback shape window (3:1 to 1:2); MAX_TALL also used by the first-big rule |
| MAX_PICTURES | 3 | fallback collage |
| MAX_REMOTE | 12 | remote pictures measured per letter |
