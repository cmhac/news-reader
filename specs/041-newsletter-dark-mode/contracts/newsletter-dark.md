# Interface contract: newsletter dark rewrite

Internal to `apps/client`. No shared data contract changes.

## `apps/client/src/feed/darkColors.ts`

```ts
export type ColorRole = 'background' | 'text' | 'line';
export interface Rgba { r: number; g: number; b: number; a: number }

/** Parses a CSS color (hex, rgb[a], hsl[a], named, transparent); undefined when it cannot. */
export function parseColor(value: string): Rgba | undefined;

/** The dark-mode replacement for one color in a role, as #rrggbb or rgba(); unknown input is returned unchanged. */
export function darkColor(value: string, role: ColorRole): string;

/** Rewrites every color in CSS declarations text (a style attribute or a <style> sheet). */
export function darkenCss(css: string): string;

/** Rewrites, in place, every color an email sets under `root`: style attributes, <style> elements, legacy attributes. */
export function darkenNewsletter(root: ParentNode): void;

/** WCAG contrast ratio of two opaque colors (used by tests and checks). */
export function contrast(a: Rgba, b: Rgba): number;
```

Rules: research R2 to R4. Pure functions; no network, no globals beyond the DOM nodes passed in.

## `prepareNewsletter(html, { mode })` (existing)

- `mode: 'dark'`: output equals today's pipeline, then `darkenNewsletter(body)` before the head is added; the frame style uses paper `#000`, link color ink, and `img, svg { filter: brightness(.9) }`. The spec 034 `:root{color-scheme:dark}` line and the spec 039 head stay.
- `mode: 'light' | 'eink'`: output byte-identical to before this feature.

## `useFrameMode(): FrameMode` (new, `apps/client/src/feed/useFrameMode.ts`)

Returns the current frame mode and re-renders its component when the root's `data-mode` attribute changes or, with no attribute, when the device's color scheme changes. Cleans up its observers on unmount.
