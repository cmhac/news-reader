# UI contract: the grouped feed

- Each part is a `<section aria-labelledby>` with an `h2`. A topic's `h2` holds a button that opens `/feed?topic=<id>`.
- The bar is `<nav aria-label="Topics">`. Tabs are buttons, and the section being read has `aria-current="true"`. Edit topics is last and opens the sheet.
- A busy tab's spoken name ends in "busier than usual".
- `/feed?topic=`, `/feed?source=` and `/feed?sender=` have no bar and keep today's list.
- E-reader: every heading stays on the page of its first item.
- `data-row` holds the item id on cards and `line:<id>` on one-line newsletters.
