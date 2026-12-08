# Phase 0 experiment results (spec 005)

Status: **in progress.** Experiments 1 and 3 are written up below as far as a cloud thread can take them. Experiment 2 (iOS and Android CI timing and cost) waits for Chris's approval of the spec because it spends GitHub Actions credit.

Written 2026-12-08 from a cloud project thread.

## 1. Can a cloud thread make and export a Design artifact with nobody watching?

**Short answer: create, edit and export-as-files work. A PNG of the rendered screen is possible with the emulator skill. Not tried: the viewer's own Export menu (it needs a person in the UI).**

| Step                                       | Worked?                                 | How                                                                                                                                                                                                                                                                                          |
| ------------------------------------------ | --------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Create a Design artifact                   | Yes                                     | `list_types` shows a "Design" type. `create_from_type` (slug from `list_types`, a title) returned an artifact with a `project/canvas.json` index. No person was needed.                                                                                                                      |
| Fill it with a screen                      | Yes                                     | Wrote `project/canvas.json` and `project/Main.dc.html` (a 390x844 phone feed screen) and sent them with `publish_files`. Files must be copied out of `/tmp` first, because `publish_files` refuses paths under `/tmp`.                                                                       |
| Edit it                                    | Yes                                     | `edit_version` changed the heading text on one file in one call.                                                                                                                                                                                                                             |
| Export the source                          | Yes                                     | `read_file` with `paths` saved both project files to disk, so a thread can commit them to a spec's `design/` folder.                                                                                                                                                                         |
| Export a PNG                               | Yes, with the `artifact-emulator` skill | The skill downloads a viewer bundle, serves the canvas locally and screenshots it with Chromium. The screenshot includes the editor chrome (toolbar, zoom, "Feed (phone)" label), so it is a check image, not a clean export. Cropping to the artboard in Playwright would give a clean PNG. |
| Open the viewer's Export and Download menu | Not tried                               | Needs a person clicking in the artifact UI.                                                                                                                                                                                                                                                  |

Limits seen: WebGL is off in the emulator, web fonts from the internet do not load (this screen used Georgia and system fonts), and the emulator's output carries a note about the account's contract version (0.2.47 served, 0.2.106 preferred).

Evidence: scratch artifact https://claude.ai/artifact/ThV75W8YZNFzTLYZ9gYFdy (private to Chris's account). Exported copies are in `docs/experiments/evidence/design-artifact/` (`Main.dc.html`, `canvas.json`, `feed-screen.png`).

**What to change**

- `design-mockups` skill (feature 003): a thread can create, edit and export mockups on its own. Steps: `create_from_type` (Design), `publish_files` for the canvas, `edit_version` for changes, `read_file` with `paths` to export the source into `specs/NNN-slug/design/`, and the emulator plus a crop for `design/screens/*.png`. Keep the "Chris makes or approves, thread exports" fallback only for the viewer's own Export menu.
- Plan, "Unverified: whether a cloud thread can create, edit and export a Design artifact": replace with the result above.
- Note that approval stays with Chris. A thread can make mockups, but nobody has judged their quality here; this screen was a plumbing test.

## 2. iOS and Android CI timing and cost

Not run yet. Planned method is in `specs/005-phase0-experiments/spec.md` (User Story 2), capped at $3 of the $12 credit.

## 3. GitHub's video upload cap, and how recordings reach pull requests

**Published cap (checked 2026-12-08):** GitHub's "Attaching files" page says videos are limited to 10 MB on free plans and 100 MB on paid plans; images and GIFs 10 MB; other files 25 MB ([docs](https://docs.github.com/en/get-started/writing-on-github/working-with-advanced-formatting/attaching-files)). Videos over 10 MB on a paid plan need an uploader who is an org member, outside collaborator, or on a paid plan.

**Observed cap: not tested yet.** The upload goes through GitHub's web upload endpoint with a browser session, which a cloud thread does not have, and Chris's computer can't be driven to attach local files. A person needs to run a two-minute test (below).

**Known finding, not retested:** threads can't post video to pull requests. `gh pr comment --attach` (gh 2.99 or newer) uses GraphQL, and the Claude Code sandbox blocks GraphQL with HTTP 403. Videos also reject alt text (`#alt`). Remaining routes: Chris runs `gh pr comment N --attach ./clip.mp4` from his own machine, or CI uploads the clips as a workflow artifact and a comment links it (artifacts download as a zip and do not play inline).

**Test for Chris** (about two minutes): create two clips, then drag each into a PR comment box without submitting, and see which one GitHub accepts.

```
ffmpeg -f lavfi -i testsrc=size=1280x720:rate=30 -b:v 8M -t 9 under.mp4   # about 9 MB
ffmpeg -f lavfi -i testsrc=size=1280x720:rate=30 -b:v 8M -t 11 over.mp4   # about 11 MB
```

Check the file sizes with `ls -l` first; adjust `-t` so one is just under 10 MB (10,485,760 bytes) and one just over.

**What to change**

- Plan, UI recordings: the 10 MB figure is confirmed by GitHub's docs and still needs the observed test; keep the split-into-parts rule.
- `CLAUDE.md` and `visual-qa` skill (feature 003): say that a thread cannot post recordings. The thread saves clips under the PR's branch or as a CI artifact and Chris attaches them with `gh pr comment --attach` from his machine. The "post the clips on the pull request" rule needs this exception, or the rule can never be met from a thread.
- CI feature (002): the recording check should accept a comment that links a CI artifact.

## Summary of changes for other features

(To be completed when experiment 2 is done.)
