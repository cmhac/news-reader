# Research

## Why the ⋯ button is not at the right edge

- **Finding**: `.nr-collection__more { margin-inline-start: auto }` and `.nr-feed__back
  { margin-inline-start: -8px }` have equal specificity, and the second wins. In the running app at
  412 px the computed margin was -8px and the button ended at 261 px in a row ending at 396 px.
- **Decision**: select `.nr-feed__back.nr-collection__more`, set the start margin to auto and mirror
  the back button's 8 px bleed on the end side.
- **Alternative rejected**: reordering the style sheets, which would break again on any import change.

## Wording

- **Decision**: "Collections" for the place, "All" for the set of every saved item.
- **Alternative rejected**: "Removed from Collections and 1 collection" repeats itself.
