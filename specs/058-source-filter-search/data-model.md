# Data model: Search the feed's source filter

No stored data changes. The panel keeps one piece of component state:

- **Search text** (`string`, starts empty each time the panel opens). Normalised with `searchText`; `''` means no search.

Derived per render:

- **Visible options**: "All sources" always, then the existing option list (sources in the feed with items, newsletters first, chosen one kept) filtered to names containing the normalised text.
- **Match count**: number of visible source options, excluding "All sources"; shown only while searching.
