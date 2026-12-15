# Data model: E-reader mode (spec 087)

No database, contract or schema change. The `theme` enum keeps `system | light | dark | eink`; `eink` is shown as "E-reader".

## Device storage (localStorage, this device only)

| Key | Values | Meaning |
| --- | --- | --- |
| `nr.mode` | a theme | Today's device copy of the chosen mode (unchanged). |
| `nr.ereader` | absent, `on`, `done` | The E-reader switch record (spec Key Entities). Absent: never switched. `on`: the app switched this device to E-reader by itself; the effective mode is E-reader whatever the account says. `done`: switched before and undone, or the reader chose a mode in Settings, or E-reader was already on; never switch again. |

Transitions: absent → `on` (recognised e-reader, mode settled, mode not already E-reader) · absent → `done` (mode already E-reader) · `on` → `done` (Undo, or any choice in Settings). `done` is final.

Effective mode = `?mode=` in the address › `nr.ereader = on` → `eink` › chosen theme › device.

## In-memory state

- **Feed pager**: `stack` of first-block keys for earlier pages, the current first key, `count` (blocks measured to fit, or unknown), and the reset key (filter + newest item when the reader is on page 1).
- **Newsletter pages**: `page` (0-based), `total` (from layout), the frame width as the page step.
