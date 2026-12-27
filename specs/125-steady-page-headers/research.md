# Research: Steady page headers

## Where the height comes from

- Decision: minimum height `--nr-target` (2.75rem) on the title row of top-level pages.
- Rationale: it is the button's own minimum height, so a row with a button does not change.
- Alternatives: smaller buttons (below the touch target size, rejected); absolutely positioned
  buttons (would overlap long titles).

## Selectors

- `.nr-admin__titlebar` (Admin), `.nr-feed__header > .nr-feed__row:first-child` (Feed, Saved) and
  `.nr-page > h1.nr-page__title` (Sources, Settings, other pages with a bare title). All three are
  existing class names, so no markup changes.

## How the test finds screens

- Decision: read the buttons in the `Main` navigation, the links in `Admin sections` and the tabs in
  `Sender groups` from the page.
- Rationale: a new tab or place is covered without editing the test. A brand new tab bar on another
  page would need one line added.
- Alternatives: screenshot comparison (sensitive to content and fonts); a layout-shift score (does
  not say what moved).
