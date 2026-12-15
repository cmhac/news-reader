# Research: Followed outlets first

- **Decision**: "Followed" = on in the reader's feed, i.e. `hidden` is false in the unread counts row `source:<id>`. Rationale: the Sources page has no other notion of following an outlet, and the coordinator confirmed this reading. Alternative: a separate follow flag (rejected: no such data).
- **Decision**: Stable partition of the catalogue order (on first, off after). Alternative: sort by name or by unread count (rejected: spec says keep current order inside each group).
- **Decision**: While `hiding` contains an outlet id, treat the outlet as still in the group it was in when the save began (remember that hidden value when the save starts, drop it when the save and the counts reload finish). Alternative: move immediately (rejected: row jumps under the finger, FR-004).
- **Decision**: Frontend only. The hidden flag already arrives with the counts the page loads; no contract change.
