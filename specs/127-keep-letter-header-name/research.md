# Research

- **Cause**: `Feed.tsx` passes `feed.find(id)` to the reading view. `leavePinned` (spec 080) removes a read newsletter from the pinned group after 30 s and, if it is older than the loaded pages, adds it nowhere. `find` then returns nothing. `Letter.tsx` only fetches by id when the entry was missing at mount, so the name falls back to "Newsletter". Reproduced with a unit test on Dec 27. The Saved page has the same path when a newsletter is unsaved.
- **Decision**: the view that is open keeps the last entry it saw (`useHeldEntry`). One place covers every way a list can drop an item.
- **Read state**: the view copies the entry's read state while the list has it, so it stays right after the entry leaves.
- **Rejected**: keeping read newsletters in the pinned group while open (changes feed behaviour, covers one path only); fetching by id again after removal (flashes the stand-in and fails offline).
