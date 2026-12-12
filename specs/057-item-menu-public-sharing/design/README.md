# Spec 057 mockups: item menu and public newsletter sharing

Design canvas (Kinds tokens): https://claude.ai/artifact/8LHcSvQPcyTtczAwoPEmNx

Generator: `/mnt/project-files/design-057/gen057.py <root>` (project files; reuses the spec 023/033/039/047 helpers). PNGs rendered at 2x with `design-038/render.js`.

| Screen | Images | What changed | Open questions |
| --- | --- | --- | --- |
| Newsletter actions on phones | `Phone-light.png`, `Phone-dark.png`, `Phone-eink.png` | Reading bar: Mark unread and Share replaced by one ⋯ "More actions" button; its menu (Mark read/unread, Stop following, Share; shared: Share public link, Stop sharing); copy confirmation; Stop following confirm dialog; feed after stop following; feed item menu with Stop following | None |
| Desktop reading view | `Desktop-light.png`, `Desktop-dark.png`, `Desktop-eink.png` | Same ⋯ button and menu in the desktop toolbar | None |
| Public newsletter page | `Public-light.png`, `Public-dark.png`, `Public-eink.png` | New signed-out page: wordmark header, sender, date, subject, images-hidden banner, cleaned newsletter, footer; "no longer shared" page; desktop browser | None (Chris: footer removed, links last until turned off, live view cleaned on the server) |

Notes: feed rows are the spec 023 sketch rows, standing in for the current feed (spec 038 colors); outlet names and newsletter are samples. The public page follows the visitor's light or dark setting; the e-ink board is for review only.
