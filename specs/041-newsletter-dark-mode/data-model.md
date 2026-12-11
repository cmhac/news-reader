# Data model: Dark mode for newsletters

No stored data changes. These are the in-memory shapes of the rewrite.

## Frame mode

`'light' | 'dark' | 'eink'` (existing `FrameMode` in `newsletterHtml.ts`). Resolved from the root's `data-mode`, else the device scheme. Now also observed for changes (`useFrameMode`, research R6). Only `dark` rewrites colors.

## Parsed color

`{ r, g, b: 0..255; a: 0..1 }`. Parsed from hex, rgb(a), hsl(a), named colors or `transparent` (research R4). An unreadable color is "unknown" and left as written.

## Color role

`'background' | 'text' | 'line'`, decided by the CSS property or legacy attribute that holds the color (research R3). Each role has one mapping (research R2):

| Role | Light input | Dark input | Strong color |
| ---- | ----------- | ---------- | ------------ |
| background | to near black, white → `#000`, faint hue | stays dark (lightness ≤ 0.32) | keeps color, lightness ≤ 0.5 |
| text | stays light (lightness ≥ 0.72) | becomes light, hue kept | same rule |
| line | dark grey (about 0.18 to 0.38) | mid grey (0.3 to 0.54) | chroma dimmed |

Transparency (alpha) passes through every mapping unchanged.

## Frame palette (dark)

| Value | Before | After |
| ----- | ------ | ----- |
| paper | `#121212` | `#000000` |
| ink, link, meta, box | `#f2f2ef`, `#7f9bff`, `#9a9a96`, `#9a9a96` | unchanged, except link becomes ink `#f2f2ef` (no accent, spec 038) |
| pictures | no filter | `brightness(.9)` |

Light and e-ink palettes are unchanged.
