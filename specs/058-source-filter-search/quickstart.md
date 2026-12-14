# Quickstart: Search the feed's source filter

## Automated

```bash
pnpm --filter client test -- SourceFilter onComputer gmailMessageLink
PW_CHROMIUM_PATH=/opt/pw-browsers/chromium pnpm --filter client e2e -- source-filter-search
pnpm gate snug
```

Expected: the box sits on the heading row at 1280 and 390 px and below the heading at 320 px, no sideways scroll; typing "cook" leaves only matching sources with "All sources" first; no-match message and Clear search work; with a mouse the box has focus on open, with touch emulation the chosen option does; Escape clears then closes; axe clean.

## Manual, on dev after deploy (Chris)

1. Phone: Feed, Sources. Expected: the keyboard does not pop up. Tap the box, type part of a newsletter's name, choose it: the feed shows only that newsletter.
2. Reopen Sources: the box is empty and the full list is back.
3. Computer: Feed, Sources, type at once (cursor is already in the box). Escape clears the text; Escape again closes the list.
