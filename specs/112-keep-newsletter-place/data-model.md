# Data model: Keep my place in a newsletter

Device storage only (no database or contract change).

**Reading places** (`localStorage` key `nr.readingPlaces.v1`): a JSON object from newsletter id to `[fraction, savedAtMs]`.

- `fraction`: number from 0 to 1, how far through the newsletter (scroll offset over scrollable height, or page over last page in e-reader mode).
- `savedAtMs`: when it was last saved.
- Rules: values 0 or below are not stored; 0.97 or more removes the entry (finished); entries older than 30 days are ignored and pruned; at most 100 entries, oldest `savedAtMs` dropped first; unreadable or malformed storage reads as empty; failed writes are ignored.
- Cleared on sign out and Gmail disconnect.
