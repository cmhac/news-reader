# Research: feed heading shows the topic

- **Decision**: use the existing `bar.name(code)` for the heading, so the heading and the bar tab always agree, including for a narrower topic from an old link. Rationale: no new naming source. Alternatives: look names up separately (rejected, could drift).
- **Decision**: drop only the leading topic name from the small line; keep "N items in your feed · newest first". Rationale: Chris approved Dec 26. Alternative: remove the whole line (rejected, loses the count).
- **Decision**: keep the list's `aria-label="Feed"`. Rationale: spec edge case; it names the region, not the filter.
