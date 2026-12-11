# UI contract: feed back button

| Property | Value |
| --- | --- |
| Shown when | the feed route has `?source=<id>` or `?sender=<id>` |
| Hidden when | `/feed` with no filter |
| Element | `<button type="button" class="nr-feed__back" aria-label="Back to all sources">` containing the `ChevronLeft` icon (aria-hidden) |
| Position | first child of the header title group, immediately before `h1.nr-feed__title`, centered on the title's first line |
| Size | at least 44 x 44 CSS px (`--nr-target`) |
| Color | `--nr-color-ink`, transparent background, no border |
| Focus | `:focus-visible` outline `--nr-focus-width` solid `--nr-color-ink` |
| Action | same as choosing "All sources": closes the source list, pushes `/feed` |
