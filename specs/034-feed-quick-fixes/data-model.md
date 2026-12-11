# Data model: Feed quick fixes

No stored data, contract or migration changes.

## Client-side values used

- **Display mode** (existing, spec 008/024): `data-mode` on the document root: `light`, `dark`, `eink`, or absent for "match device". New derived value: the declared **color scheme** = `dark` when the mode is `dark`, or absent and the device prefers dark; `light` otherwise.
- **Frame mode** (existing, `frameMode` in `feed/newsletterHtml.ts`): `light`, `dark` or `eink`. Frame color scheme = `dark` for `dark`, `light` otherwise.
- **Source count** (existing `SourceCount`): `key`, `name`, `kind`, `unread`, `total`, `hidden`, `filter`. Listing rule in "Show in feed": `kind != bluesky` AND (`key == current` OR (`total > 0` AND NOT `hidden`)).
