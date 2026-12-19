# Research: First big picture as a newsletter's featured picture

## R1. Size of the largest lead picture

- **Finding**: The lead card's picture is full width at 16:10 (`FeedItem.css`). The feed list is the whole screen below 48rem (up to 768 px, a tablet in portrait), 26rem (416 px) beside a newsletter on desktop, and about 360 to 430 px on phones. The widest the lead gets is about 768 × 480 CSS pixels.
- **Decision**: first-big minimum 800 × 400 real pixels (Chris, Dec 19); fallback floor stays 300 × 150.

## R2. How many letters have no big picture

- **Finding** (read-only on dev, Dec 19): of 202 letters with a featured picture today (the largest one), 179 are at least 800 wide and 23 (11%) are not; 11 are under 640. A single 800 × 400 rule would have left those 23 with no picture.
- **Decision**: two tiers, as Chris chose: fallback is spec 044's rule unchanged.

## R3. Re-choosing existing letters

- **Finding**: `save_featured` inserts with ignore-duplicates on (letter, position), so re-saving would keep an old first row. The catch-up (`featured_image_backlog`) lists letters whose `featured_checked_at` is null, from approved senders, in the last 30 days, 20 per reader per run.
- **Decision**: `save_featured` deletes the letter's earlier picture rows before inserting the new ones. A migration function `featured_image_recheck(p_since)` sets `featured_checked_at = null` for letters since that time, and the migration calls it once for the last 30 days. Old pictures stay on the cards until each letter is re-chosen. Alternative rejected: delete the rows too (cards would lose pictures for a few runs).

## R4. Early stop when measuring

- **Finding**: today all remote candidates (up to 12) are measured at once. With first-big, a letter whose first picture is big needs only that one.
- **Decision**: measure in reading order in groups of 3 and stop at the first group that has a big-enough picture; pictures sent in the email (already sized) are free. If no group has one, all measured sizes feed the fallback. Alternative rejected: measure one at a time (slow for letters that need the fallback).

## R5. The in-app copy

- **Finding**: `featured.ts` ports `featured.py` and both run the shared fixture `featured-cases.json`, generated from the worker.
- **Decision**: change both, regenerate the fixture with `write_all`, and add letters to `fixtures/featured/letters.json` for the Buffett-style case (small first picture, larger later one) and for the fallback.
