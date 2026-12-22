---
name: design-mockups
description: Use while writing a spec whose UI impact is significant (new screens or a visible redesign) to make mockups, export them to the spec's design folder and get Chris's approval before any UI code.
---

# Design mockups

A significant UI change gets mockups that Chris approves before any UI code is written (constitution VII). This skill makes them and keeps them in the repo.

## When to use

- The spec's header says **UI impact**: significant.
- Not for `none` or `minor` changes (no new screen), which go straight to visual QA.

## Steps

1. **Check the design system.** Read the design system feature's output (tokens, components) once it exists in `packages/ui`. Mockups use those tokens and components, not new ones. `packages/ui` is the source of truth: import `@news-reader/ui`, look at the snapshot pages at `/__ui/<name>?mode=light|dark|eink` (`pnpm dev:web`), and match their spacing, type and states. If it does not exist yet, say so in `design/README.md` and use the plain mode rules in the plan (light, dark and e-ink).
2. **Draft the mockups as Design artifacts.** If this thread can create Design artifacts (the phase 0 experiment in spec 005 records whether it can), make one per screen and state. If it cannot, ask Chris for them in the spec's thread and wait; do not invent an image export.
   Write all text in the mockups with the `ui-copy` skill. Chris approves the wording along with the design.
3. **Cover every mode and width.** Each screen in light, dark and e-ink, at desktop and phone width, plus the empty, loading and error states that matter.
4. **Export copies to the spec.** Put PNGs in `specs/NNN-slug/design/` (the exported copy of each screen) and keep the Design artifact link in the README.
5. **Keep `design/README.md` current.** One entry per screen: name, link, image file, what changed, open questions. `pnpm gate spec-check` fails a significant spec without `design/README.md`.
6. **Ask Chris to approve.** Open or update the draft pull request with only the spec and the design folder. Do not start the plan or any UI code until Chris says the mockups are approved.
7. **After approval,** the implementation compares screenshots with these files in the visual-qa skill.

## Output

- `specs/NNN-slug/design/` with the screen PNGs and `design/README.md`.
- A pull request link to send to Chris for approval.

## Never

- Never write UI code before Chris approves the spec and its mockups.
- Never edit the mockups after approval without telling Chris what changed.
- Never skip the e-ink or dark variants because they look the same; show them.
- Never use `--no-verify`. Do not merge the pull request unless Chris has explicitly given permission naming it; Chris merges.
