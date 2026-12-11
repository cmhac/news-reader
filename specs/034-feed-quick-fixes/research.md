# Research: Feed quick fixes

## R1. Why the scroll bar track is white in dark mode (#62)

- **Finding**: Nothing in the app declares `color-scheme` (checked `apps/client/src/app.css`, `packages/ui/src/tokens/tokens.css`, `index.html`). Without it, browsers draw their built-in scroll bars, tracks and form controls in the light scheme, whatever the page background. The display mode is set by `packages/ui/src/tokens/mode.ts` as `data-mode` on the root (`light`, `dark`, `eink`), or no attribute for "match device", which tokens.css resolves with `prefers-color-scheme`.
- **Decision**: In `app.css`, declare `color-scheme: light` on `:root`, `dark` for `:root[data-mode='dark']`, and `dark` for `:root:not([data-mode])` inside `@media (prefers-color-scheme: dark)`. E-ink and light stay light. This mirrors the selectors the tokens already use, so the scheme always matches the ground color and follows a mode change at once (it is just the attribute).
- **Rationale**: The CSS Scrollbars spec says that with `scrollbar-color: auto` the browser may adjust scroll bar colors to match `color-scheme` ([W3C CSS Scrollbars Level 1](https://www.w3.org/TR/css-scrollbars-1/)). Declaring the scheme is the standard fix and keeps the platform's own scroll bars (coordinator, clarify Q3).
- **Alternatives**: `scrollbar-color` with token colors (rejected in clarify Q3: more code, custom look); hiding scroll bars or `overflow: hidden` (forbidden by CLAUDE.md and the spec).
- **Where it lives**: `app.css`, not `tokens.css`, because lane E owns the tokens.

## R2. The newsletter frame (FR-007)

- **Finding**: The newsletter is shown in a sandboxed iframe whose document gets its CSS from `frameCss(mode)` in `feed/newsletterHtml.ts`; its body background is the paper color (#121212 in dark). The frame is its own document, so the app root's `color-scheme` does not reach its scroll bar in every engine (a WebKit report filed June 2026 says iframes there do not follow the parent's `color-scheme`, unlike Chrome and Firefox: [WebKit bug 316680](https://bugs.webkit.org/show_bug.cgi?id=316680)).
- **Decision**: Add `:root{color-scheme:dark}` to the frame CSS in dark mode and `light` otherwise, so the frame's own scroll bar matches in every engine.
- **Note**: When an iframe's scheme differs from its embedding element's, browsers may paint an opaque backdrop behind it; here both match (dark with dark, light with light and e-ink), and the frame body paints its own paper color anyway.
- **Ownership**: Coordinator approved this one line (clarify Q1); lane F ("Give newsletters more room on phones") was told to keep it when merging.

## R3. Which sources are "in the reader's feed" (#55)

- **Finding**: `feed.counts` (`SourceCount`) carries `hidden` per source from spec 024's per-reader hidden outlets. The All sources total already skips hidden sources (`Feed.tsx`). `SourceFilter` lists every non-Bluesky source with items and labels hidden ones.
- **Decision**: Filter out `c.hidden` unless `c.key === current` (clarify Q2). Keep the existing items-only and Bluesky rules.

## R4. Empty pane (#48)

- **Decision**: Text "Nothing selected"; `.nr-feed__aside-empty` becomes a flex item that fills the pane (`flex: 1`, `display: flex`, `align-items: center`, `justify-content: center`, `margin: 0`, `text-align: center`), keeping meta color and small text.
