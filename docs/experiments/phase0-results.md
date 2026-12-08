# Phase 0 experiment results (spec 005)

Status: **complete except two checks that only Chris can do:** the observed video upload cap (experiment 3) and reading the GitHub billing page (experiment 2).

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

**Short answer: on a tiny sample app an iOS job took about 2 minutes and an Android job about 5, far under the plan's 20-minute iOS guess. The sample has no real UI tests, so treat these as the floor, not the estimate. Billing could not be read from a thread, so the dollar figures are computed from GitHub's published price and need one check against Chris's billing page.**

**Method.** A throwaway Capacitor 9.1.1 app (one static page, no framework) lives in `docs/experiments/ci-timing/sample-app/`. Two temporary workflows (copies in `docs/experiments/ci-timing/workflows/`, removed from `.github/workflows/` before merge) generated the native project in CI with `cap add`, built it, booted a simulator or emulator, installed and launched the app, and took a screenshot. They ran on `macos-15` and `ubuntu-24.04` runners. Durations come from the GitHub Actions jobs API (step start and end times), so the table is exact to the second.

| Run       | Job          | Result | Total | Build          | Boot, install, launch, screenshot | Link                                                                 |
| --------- | ------------ | ------ | ----- | -------------- | --------------------------------- | -------------------------------------------------------------------- |
| iOS 1     | macos-15     | passed | 109 s | 27 s           | 63 s                              | [run](https://github.com/cmhac/news-reader/actions/runs/47970539625) |
| iOS 2     | macos-15     | passed | 128 s | 28 s           | 79 s                              | [run](https://github.com/cmhac/news-reader/actions/runs/47971245219) |
| iOS 3     | macos-15     | passed | 119 s | 32 s           | 65 s                              | [run](https://github.com/cmhac/news-reader/actions/runs/47971282639) |
| Android 3 | ubuntu-24.04 | passed | 302 s | 116 s (Gradle) | 145 s (+17 s freeing disk)        | [run](https://github.com/cmhac/news-reader/actions/runs/47972039628) |
| Android 4 | ubuntu-24.04 | passed | 260 s | 97 s           | 141 s (+12 s)                     | [run](https://github.com/cmhac/news-reader/actions/runs/47972874148) |
| Android 5 | ubuntu-24.04 | passed | 298 s | 141 s          | 135 s (+10 s)                     | [run](https://github.com/cmhac/news-reader/actions/runs/47972912079) |

Setup (checkout, Node, `npm ci`, `cap add`) was under 15 seconds on both. Runner queue time was 1 to 3 seconds in every run. All runs were cold: no Gradle, npm or Xcode cache was configured, so a cached run would be somewhat faster on Android.

**Two failed runs, both billed and both useful**

- [Android 1](https://github.com/cmhac/news-reader/actions/runs/47968857846) failed after 13 s: **Capacitor CLI 9.1.1 requires Node 24 or newer** ("The Capacitor CLI requires NodeJS >=24.0.0"). Anything in this repo that runs `cap` (native-shells feature, CI) needs Node 24.
- [Android 2](https://github.com/cmhac/news-reader/actions/runs/47969124928) failed after 831 s: the emulator refused to start with "Not enough space to create userdata partition. Available: 5946 MB, need 7373 MB", then the action waited 11 minutes for a device that never came. A thread can't cancel runs (the API returns 403), so a stuck job runs to its timeout. Fix used: delete the preinstalled .NET and Haskell toolchains (about 15 s), set `disk-size: 2048M`, and put `timeout-minutes: 12` on the emulator step.

**Cost.** GitHub's billing docs say Free includes $12 a month in compute, expressed in dollars, with macOS standard runners at $0.062 a minute and Linux 2-core at $0.006 ([GitHub docs](https://docs.github.com/en/billing/concepts/product-billing/github-actions), checked 2026-12-08). The docs page does not state how job time is rounded; I assumed each job rounds up to a whole minute, as GitHub has long done. The runs' `timing` endpoint returned 0 billable milliseconds for this private repository, so it can't confirm billing, and the billing API is blocked for threads. **Chris: please open Settings, Billing and plans, Usage and check that this thread's macOS runs show 6 to 9 minutes in total (3 jobs, 2 to 3 minutes each) and under $0.60.** That will confirm the rounding and that $12 is the live allowance.

| Job            | Measured     | Billed minutes (rounded up) | Cost per run   |
| -------------- | ------------ | --------------------------- | -------------- |
| iOS sample     | 109 to 128 s | 2 to 3                      | $0.12 to $0.19 |
| Android sample | 260 to 302 s | 5 to 6                      | $0.03 to $0.04 |

This feature's own spend, including failures: the three iOS runs (up to about $0.56) and the five Android runs (about $0.20, mostly the stuck 14-minute one), well under the $3 cap.

**What the sample leaves out.** The real client is bigger than one static page. It adds the web build, a larger Xcode and Gradle build, the Appium or WebdriverIO session, and the key-flow tests with screenshots. The plan's 20 minutes is plausible for that, but this experiment does not measure it. To turn the sample into an estimate, the table below shows monthly iOS cost per job length and policy, at $0.062 a minute (the Android and Electron jobs on Linux add cents).

| iOS job length        | Decided policy (about 12 runs: weekly main, labeled PRs, release tags) | Nightly (30 runs) | Every client PR (about 40 runs) |
| --------------------- | ---------------------------------------------------------------------- | ----------------- | ------------------------------- |
| 3 min (sample)        | $2.2                                                                   | $5.6              | $7.4                            |
| 10 min                | $7.4                                                                   | $18.6             | $24.8                           |
| 20 min (plan's guess) | $14.9                                                                  | $37.2             | $49.6                           |

The run counts per policy are my assumptions, not measurements. The decided policy fits inside $12 up to roughly 16 minutes a job; nightly stays inside it only below about 6 minutes; iOS on every PR fits only if jobs stay under about 5 minutes.

**What to change**

- Plan, Native shell tests, "Cost decides where iOS runs": replace "The 20 minutes is a guess" with the measured sample times above and say the real job still has to be measured when native-shells lands, using this workflow as the template. The decided policy stands.
- Plan and native-shells feature: pin Node 24 for any job that runs the Capacitor CLI.
- CI feature (002) and native-shells: copy the Android emulator fixes (free disk, small `disk-size`, 12-minute step timeout); the iOS job needs no special setup beyond `cap add ios` and `xcodebuild` with `CODE_SIGNING_ALLOWED=NO`.
- Add a step to the native-shells spec to record the real iOS job time in its first run and compare it with the table.

## 3. GitHub's video upload cap, and how recordings reach pull requests

**Published cap (checked 2026-12-08):** GitHub's "Attaching files" page says videos are limited to 10 MB on free plans and 100 MB on paid plans; images and GIFs 10 MB; other files 25 MB ([docs](https://docs.github.com/en/get-started/writing-on-github/working-with-advanced-formatting/attaching-files)). Videos over 10 MB on a paid plan need an uploader who is an org member, outside collaborator, or on a paid plan.

**Observed cap: not tested yet.** The upload goes through GitHub's web upload endpoint with a browser session, which a cloud thread does not have, and Chris's computer can't be driven to attach local files. A person needs to run a two-minute test (below).

**Known finding, not retested:** threads can't post video to pull requests. `gh pr comment --attach` (gh 2.99 or newer) uses GraphQL, and the Claude Code sandbox blocks GraphQL with HTTP 403. Videos also reject alt text (`#alt`). Remaining routes: Chris runs `gh pr comment N --attach ./clip.mp4` from his own machine, or CI uploads the clips as a workflow artifact and a comment links it (artifacts download as a zip and do not play inline).

**Chris's decision (2026-12-08): recordings become artifacts.** Agents publish each recording as an artifact and put the link in a pull request comment for Chris to review. This replaces `gh pr comment --attach`, so the GraphQL block and the 10 MB cap no longer matter for recordings.

Tested from a cloud thread: a plain page artifact with a 3-second MP4 beside it, published with `publish_files` (the artifact server accepts MP4 and WebM; files up to 32 MiB each, 64 MiB per publish). In a local copy of the viewer the video loaded (3.0 s, 640 px wide, no error). The test page is https://claude.ai/artifact/844AdYFoCWfsnJpgXGdcwR. A thread can also post the link as a PR comment through the REST API, which is not blocked. Two limits to design for: a new artifact is visible only to its owner (the thread cannot share it, which suits a private repo with Chris as the only reviewer), and a page is reviewed for sharing outside the organization after publish, so MP4 or WebM only.

The 10 MB cap test below is now optional, only needed if someone wants to keep `gh --attach` as a second route.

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

| Result                                               | Target                                                           | Change                                                                                              |
| ---------------------------------------------------- | ---------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| Threads can make and export Design artifacts         | `design-mockups` skill (003), plan "Unverified" paragraph        | Replace the fallback with the working steps in experiment 1; keep Chris's approval at the spec gate |
| Threads can't post video to PRs                      | `CLAUDE.md` rule, `visual-qa` skill (003), recording check (002) | Thread saves the clips and Chris attaches them; accept a CI-artifact link                           |
| Video cap is 10 MB on free plans per GitHub docs     | Plan, UI recordings                                              | Keep the split rule; confirm with the test in experiment 3                                          |
| iOS about 2 min, Android about 5 min on a sample app | Plan, Native shell tests                                         | Replace the guess with measurements; re-measure with the real app                                   |
| Capacitor CLI needs Node 24                          | native-shells, CI (002)                                          | Pin Node 24                                                                                         |
| Android emulator needs disk freed and a step timeout | CI (002), native-shells                                          | Copy the workflow fixes                                                                             |
| Threads can't cancel workflow runs or read billing   | `CLAUDE.md`                                                      | Say so; set `timeout-minutes` on every job                                                          |
