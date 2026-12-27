# Research

## Where "Show hidden items" lives

**Decision**: a value kept in memory per data source, read with a small hook by the feed and Settings. **Rationale**: it must survive moving between Settings and the feed and be off after a reload, as before. **Alternatives**: saved on the device (would break "off again when reopened"); in the address (lost on a tab tap).

## Waiting senders on Sources

**Decision**: one row that opens Review newsletters; the feed banner opens that screen too, and `/sources#review` is no longer used. **Rationale**: approved design. **Alternatives**: keeping three senders inline (the design Chris passed over).

## Back

**Decision**: the arrow goes back the number of history entries recorded when the page was opened from elsewhere, else to a fixed parent (full feed for topics, Sources for the two Sources pages). **Rationale**: the rule already used for one-source feeds (spec 088). Picking several topics records nothing, so back goes to the full feed.

## Letters

**Decision**: sort and group by the name without a leading "The"; names not starting with a letter go under "#", first; accents are ignored.
