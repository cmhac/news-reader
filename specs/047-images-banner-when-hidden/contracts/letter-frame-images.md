# UI contract: LetterFrame images controls (spec 047)

## `ImagesBanner` (new, `@news-reader/ui`)

```ts
interface ImagesBannerProps {
  /** Phones: one compact row with short labels. */
  compact?: boolean;
  /** Sender's name, for the compact "Always" button's accessible name. */
  sender?: string;
  /** Omitted: text only (the "notice" state). */
  onLoadImages?: () => void;
  /** Omitted when the sender is unknown. */
  onAlwaysForSender?: () => void;
}
```

- Root: `role="region"`, `aria-label="Remote images hidden"`, class `nr-images-banner` (+ `nr-images-banner--compact`).
- Wide text: "Remote images and trackers are hidden until you load them." Compact text: "Images hidden."
- Buttons: Load images (class `nr-images-banner__load`); wide "Always for this sender"; compact "Always" with `aria-label="Always load images from <sender>"`.
- No close control. Not `role="alert"`/`status`.

## `LetterFrame` (changed)

- `images.state` `prompting` or `notice`: renders `ImagesBanner` directly under the bar, before `notices`; the bar has no images button. `compact` = `layout === 'stacked'`.
- `loaded` or `always`: `ImagesButton` in the bar as in spec 039; no banner.
- `hidden` or no `images`: neither.

## `Letter` (client, changed)

- Phone apps: a click on a hidden picture inside the newsletter focuses `.nr-images-banner__load` while the banner shows; otherwise opens the images menu.
