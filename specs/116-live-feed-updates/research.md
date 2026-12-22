# Research

## How a check finds what is new

**Decision**: read pages from the top until reaching the last item already loaded, then add the entries not held.

**Rationale**: the order lifts rarely posting sources (spec 093) and Gmail can deliver a newsletter late with an old time, so a new item can rank anywhere in the loaded range. Only reading that range finds them all.

**Alternatives**: asking only for items newer than the newest one on screen (what the popup counted) misses late and lower-ranked arrivals. Reading just the first page leaves gaps after a long absence.

## Keeping the reader's place

**Decision**: before the list changes, note the first items on screen; after it changes, scroll so the first one still there is where it was. At the very top, do nothing. Returning from a newsletter on a phone uses the same items.

**Rationale**: the list already turns off the browser's own scroll anchoring because it was inconsistent (spec 076). Measuring an item works for any insertion, where the old height difference only worked for the pinned group.

## The "Checking…" line

**Decision**: show it only for a check the reader asked for.

**Rationale**: on phones it also appeared for the timed checks, pushing the list down and back every 2 minutes, which breaks "the list does not move".

## E-reader pages

**Decision**: page 1 lays itself out again when a row is inserted in it; later pages keep their exact rows; paging back to page 1 starts from the newest row.
