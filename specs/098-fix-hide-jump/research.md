# Research: Feed stays put when an item is hidden

## R1: Where the jump comes from

- **Decision**: Exclude hidden ids from spec 080's leaving-row place-keeping.
- **Rationale**: Reproduced on main (phone project, 18 pinned, scrolled 600px): the row above a hidden pinned newsletter moved 129px. Disabling only the `kept` scroll adjustment in `Feed.tsx` made the movement 0px. With `overflow-anchor: none` on the scroller, doing nothing on a hide gives the wanted result: rows above stay, rows below fill the gap.
- **Alternatives considered**: anchor on the row above the hidden one (works, but adds layout reads for something the browser already does right when left alone); re-enable native scroll anchoring (rejected in spec 076 as inconsistent across browsers).

## R2: Undo

- **Decision**: An id that returns to the pinned group through Undo is not counted as an arrival for spec 076's grow compensation.
- **Rationale**: The grow step scrolls down by the whole height added, which suits rows joining above the reader but moves the rows above an on-screen restored row up. Doing nothing lets the restored row push the rows below down, which is the wanted behaviour.
- **Alternatives considered**: per-row anchoring for mixed changes. If Undo and a live arrival land in the same render (very rare), the arrival's compensation still runs for the whole growth; accepted.

## R3: How the feed tells a hide from a read leaving

- **Decision**: `Feed.tsx` keeps a small set of ids the reader hid while on this feed (from `feed.hiddenUndo`, which `setHidden` sets in the same update that drops the row). The helper takes previous ids, current ids and that set and returns the ids that need leaving-row place-keeping and whether the group grew by real arrivals.
- **Rationale**: No change to `useFeed`'s public shape; the signal already exists.
- **Alternatives considered**: a new field on `Feed` naming why a row left; larger change with no extra benefit.
