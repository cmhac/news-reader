# Design artifacts: dark mode for newsletters

Status: **approved** (coordinator, Dec 11, 2026; Chris approved building on a decision card the same day). Chris chose the approach (our own color rewrite, not the Dark Reader library) on Dec 11, 2026 after the recorded spike: https://claude.ai/artifact/6zVP9ESohuNwgg5Mq4Lvd3.

Reference artifact: [Newsletter dark mode (spec 041)](https://claude.ai/artifact/1S7ahucFksA4B6PW7Lnw37) (Design canvas, slug 0381a667-3de4-4b41-8472-9c607365124a). It reuses the spec 039 boards (option A bar, desktop pane) and the Kinds tokens of spec 008. The newsletters shown are made-up samples shaped like common builders (a builder-style letter, a tan magazine letter, a table news letter), not real senders. Their dark versions are produced by the spike's color rewrite, so they show what the code will do. PNG copies (2x) are in `png/`. Generator: `design-041/gen041.py` in the project files (samples in `samples.py`, rewrite in `rewrite-core.mjs`), rendered with `design-039/render.js`.

| Screen | Artifact link | Image | What changed | Open questions |
| ------ | ------------- | ----- | ------------ | -------------- |
| Dark, phones: three samples, today next to the rewrite | [Newsletter dark mode (spec 041)](https://claude.ai/artifact/1S7ahucFksA4B6PW7Lnw37) | [png/Phones-dark.png](png/Phones-dark.png) | Dec 11: first draft; clarify: pictures dimmed to 90%, chart picture added | None |
| Dark, desktop: table news letter beside the feed | [Newsletter dark mode (spec 041)](https://claude.ai/artifact/1S7ahucFksA4B6PW7Lnw37) | [png/Desktop-dark.png](png/Desktop-dark.png) | Dec 11: first draft | None |
| Light, phones: unchanged | [Newsletter dark mode (spec 041)](https://claude.ai/artifact/1S7ahucFksA4B6PW7Lnw37) | [png/Phones-light.png](png/Phones-light.png) | Dec 11: first draft | None |
| Light, desktop: unchanged | [Newsletter dark mode (spec 041)](https://claude.ai/artifact/1S7ahucFksA4B6PW7Lnw37) | [png/Desktop-light.png](png/Desktop-light.png) | Dec 11: first draft | None |
| E-ink, phones: unchanged | [Newsletter dark mode (spec 041)](https://claude.ai/artifact/1S7ahucFksA4B6PW7Lnw37) | [png/Phones-eink.png](png/Phones-eink.png) | Dec 11: first draft | None |
| E-ink, desktop: unchanged | [Newsletter dark mode (spec 041)](https://claude.ai/artifact/1S7ahucFksA4B6PW7Lnw37) | [png/Desktop-eink.png](png/Desktop-eink.png) | Dec 11: first draft | None |

## Notes

- Dark frame paper goes from #121212 to pure black (#000).
- Pictures show at 90% brightness in dark mode (clarify); light and e-ink unchanged.
- Strong colored backgrounds (buttons, badges) keep their color, darkened enough for light text; pale and neutral backgrounds go to black or a faint tint.
- The app's own pieces in the frame (date and subject head, "Image hidden" boxes) use the app's dark ink and meta colors, never the retired accent.
- Where these boards and the built code differ, the built code wins once approved changes are recorded here.
