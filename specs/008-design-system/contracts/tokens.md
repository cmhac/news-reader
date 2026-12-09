# Contract: design tokens

The single source of truth is `packages/ui/src/tokens/tokens.ts`; `tokens.css` is generated from it. Values below are the approved direction F and are asserted by tests.

| Token | Light | Dark | E-ink |
| --- | --- | --- | --- |
| `color.ground` | `#F1F2EE` | `#000000` | `#FFFFFF` |
| `color.ink` | `#141815` | `#F2F2EF` | `#000000` |
| `color.ink2` | `#454B46` | `#BEBEBA` | `#000000` |
| `color.meta` | `#5C645E` | `#9A9A96` | `#000000` |
| `color.line` | `#C9CEC8` | `#2A2A2A` | `#000000` |
| `color.accent` | `#2543B8` | `#7F9BFF` | `#000000` |
| `color.imagePlaceholder` | `#D9DDD6` | `#1A1A1A` | hatched, no fill colour |

Dark ground is exactly `#000000` with no blue or purple tint; no token in any mode is orange, vermilion or coral. The accent marks unread state only. Light and dark text tokens meet AA on the ground they sit on; e-ink contains only `#000000` and `#FFFFFF`.

Type: `font.serif` Literata (headlines and reading), `font.sans` Schibsted Grotesk (interface). Sizes in `rem`: lead headline 28px-equivalent at 1.12, headline 19 at 1.25, dek and post text 16 at 1.45, label 12 uppercase 600 with 0.07em tracking, time 13 tabular. Unread headline weight 700, read 400 at the same size. Spacing is a 4px scale. Touch targets are at least 44px. In e-ink, borders are 2px and `motion.*` is zero.

Ionic variables set from these tokens: `--ion-background-color`, `--ion-text-color`, `--ion-toolbar-background`, `--ion-toolbar-color`, `--ion-item-background`, `--ion-border-color`, `--ion-font-family`.
