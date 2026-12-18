# Interface notes: text size

No external or data contract changes (no schema, table or worker interface).

## Shared UI

- `TextSizeSlider` (`@news-reader/ui`): props `step: 0..3`, `onChange(step)`, optional `idPrefix`. Renders a native range input labelled "Text size", the step name ("Small", "Default", "Large", "Extra large") as `aria-valuetext` and as visible text, "A" at the small end and a larger "A" at the big end, and four tick marks. 44 px tall target.
- `ActionMenu`: new optional prop `footer?: ReactNode`, rendered below the items inside the menu, outside the roving focus list.
- `LetterFrame`: `more` (an `ActionMenuProps`) carries `footer` unchanged.

## Page root

- `--nr-text-scale` custom property on `<html>`: `0.9 | 1 | 1.2 | 1.45`. Every `--nr-text-*` token is `calc(<rem> * var(--nr-text-scale, 1))`.

## Newsletter frame

- `prepareNewsletter(html, { ..., textScale })` returns HTML whose frame base sizes and the sender's absolute font sizes are multiplied by `textScale` (default 1: output identical to today).
