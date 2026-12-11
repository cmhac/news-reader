# UI contract: Feed quick fixes

## Reading pane, nothing open (wide screens)

- Text: exactly `Nothing selected`.
- Centered horizontally and vertically within `.nr-feed__aside`; meta color, small text.

## Color scheme

| Root `data-mode` | Device | Computed `color-scheme` on `<html>` |
|---|---|---|
| `light` | any | `light` |
| `eink` | any | `light` |
| `dark` | any | `dark` |
| absent | light | `light` |
| absent | dark | `dark` |

Newsletter frame document: `color-scheme` is `dark` in dark frame mode, `light` in light and e-ink.

## "Show in feed" list

- First option "All sources".
- Then each non-Bluesky source with items that the reader has not hidden.
- A hidden source appears only when it is the current filter, labeled `<Kind> · hidden from your feed`.
