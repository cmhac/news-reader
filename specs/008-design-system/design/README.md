# Design artifacts: design system

Status: **direction F "Kinds" chosen by Chris (Dec 9, 2026); spec approved by Chris Dec 9.** Decisions are recorded in Clarifications in `../spec.md`.

Reference artifact: [F "Kinds"](https://claude.ai/artifact/Qrouq6YTunuy2aFJWJMAEi) (Design artifact). It shows no article detail page: tapping an item opens the in-app web view frame, with the newsletter image prompt ("Load images", "Always for this sender"). PNG copies of every board are in `png/`, exported Dec 9 from the artifact's current version.

| Screen | Artifact link | Image | What changed | Open questions |
| ------ | ------------- | ----- | ------------ | -------------- |
| Light, phone: Tokens, item kinds, feed, article and newsletter in the in-app frame, navigation, empty and error | [F "Kinds"](https://claude.ai/artifact/Qrouq6YTunuy2aFJWJMAEi) | [png/Phone-light.png](png/Phone-light.png) | Dec 9: no detail page, no boxed newsletter, "Bluesky" label, image approval prompt | None |
| Light, desktop: Sidebar, feed, frame beside the feed, newsletter image prompt, item kinds, tokens, states | [F "Kinds"](https://claude.ai/artifact/Qrouq6YTunuy2aFJWJMAEi) | [png/Desktop-light.png](png/Desktop-light.png) | Dec 9: no detail page, no boxed newsletter, "Bluesky" label, image approval prompt | None |
| Dark (true black), phone: Same boards as light, phone | [F "Kinds"](https://claude.ai/artifact/Qrouq6YTunuy2aFJWJMAEi) | [png/Phone-dark.png](png/Phone-dark.png) | Dec 9: no detail page, no boxed newsletter, "Bluesky" label, image approval prompt | None |
| Dark (true black), desktop: Same boards as light, desktop | [F "Kinds"](https://claude.ai/artifact/Qrouq6YTunuy2aFJWJMAEi) | [png/Desktop-dark.png](png/Desktop-dark.png) | Dec 9: no detail page, no boxed newsletter, "Bluesky" label, image approval prompt | None |
| E-ink, e-reader portrait: Pure black and white | [F "Kinds"](https://claude.ai/artifact/Qrouq6YTunuy2aFJWJMAEi) | [png/Ereader-portrait.png](png/Ereader-portrait.png) | Dec 9: no detail page, no boxed newsletter, "Bluesky" label, image approval prompt | None |
| E-ink, e-reader landscape: Pure black and white | [F "Kinds"](https://claude.ai/artifact/Qrouq6YTunuy2aFJWJMAEi) | [png/Ereader-landscape.png](png/Ereader-landscape.png) | Dec 9: no detail page, no boxed newsletter, "Bluesky" label, image approval prompt | None |
| Accent options: Cobalt (chosen), forest green, raspberry, ink only | [F "Kinds"](https://claude.ai/artifact/Qrouq6YTunuy2aFJWJMAEi) | [png/Accents.png](png/Accents.png) | Dec 9: no detail page, no boxed newsletter, "Bluesky" label, image approval prompt | None |

## Source of truth after implementation

`packages/ui` (`@news-reader/ui`) now implements these boards. Where a board and the built components differ, the built components win: see the snapshot pages at `/__ui/<name>?mode=light|dark|eink` and `specs/008-design-system/visual-qa/report.json`. The boards stay as the approved reference for the direction.
