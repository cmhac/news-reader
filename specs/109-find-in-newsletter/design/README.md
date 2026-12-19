# Mockups: find in a newsletter

These screens are screenshots of the running app (sample reader, `pnpm dev:web`, `/feed?demo=reader`) with the proposed find bar and highlights drawn on top using the app's own tokens and classes (Kinds design system). The sample letter was lengthened with a few extra paragraphs so there are several matches. Generator: `shoot109.cjs` (kept in the project files, `design-109/`).

Each screen exists in light, dark and e-ink (`png/<mode>-<name>.png`).

| Screen | File name | What it shows |
| --- | --- | --- |
| A | `A-phone-menu` | Phone: "Find in newsletter" is the first item in the reader's ⋯ menu. |
| B | `B-phone-matches` | Phone: slim find bar under the top bar, "3 of 11", all matches highlighted, current match stronger (fill and outline). In e-ink the matches are underlined and the current one is inverted; the e-reader page bar stays at the bottom. |
| C | `C-phone-none` | Phone: "No matches", previous and next disabled. |
| D | `D-desktop-menu` | Desktop: the same ⋯ menu item (Ctrl/Cmd+F opens the bar too). |
| E | `E-desktop-matches` | Desktop: the bar sits under the Feed bar across the reading pane. |

Design choices to approve:

- The bar sits at the top, under the existing bar, so the on-screen keyboard never covers it and it does not take space from the bottom (the e-reader page bar lives there).
- Highlights never rely on color alone: current match = stronger fill plus a 2 px outline (color modes), inverted text (e-ink). Other matches = tint (color modes), underline (e-ink).
- Not mockable here: the on-screen keyboard and the paged e-reader scroll; both are covered by the spec and tests.

Open questions: see the clarify step in the pull request.
