# Quickstart: validate recordings as artifacts

Prerequisites: `corepack enable && pnpm install`, ffmpeg, `PW_CHROMIUM_PATH=/opt/pw-browsers/chromium` in cloud threads, a branch with a committed frontend change.

1. `pnpm record:ui`. Expect `.recordings/index.html`, MP4 files and `manifest.json`; the folder is under 48 MiB; the output lists the four steps.
2. `pnpm gate recording-check`. Expect exit 0 with no link (the clarified rule).
3. Make another frontend commit, run `pnpm gate recording-check`. Expect exit 1 saying the recording is stale and naming the steps, with no mention of `--attach`.
4. `pnpm record:link https://example.com/x`. Expect exit 1. `pnpm record:link https://claude.ai/artifact/<id>`. Expect exit 0 and `artifactLink` in the manifest.
5. Publish `.recordings/` (minus `manifest.json`) with `publish_files`, open the link, play each clip. Post the comment with `gh api` and confirm `pnpm gate recording-link --base origin/main` passes in CI.
6. `grep -rniE -- '--attach|Chris uploads|hand the clips' CLAUDE.md .claude tooling/src tooling/README.md .specify/memory` returns nothing (SC-004).
7. `pnpm check:tooling` passes with coverage floors unchanged.

## Results (2026-12-08, commit 0869223c)

- Steps 1 to 5 passed on the placeholder `/feed` route: 4 clips, 60 KB bundle, `index.html` plays all four clips (readyState 4, no error), published as https://claude.ai/artifact/J6SZLGoVLbrMGY56xZK7Wg, comment posted with `gh api` on this PR, `pnpm record:link` stored the link, `pnpm gate recording-check` exits 0.
- A non-artifact URL is rejected by `pnpm record:link`.
- Step 6 is enforced by `tooling/claude-hooks/tests/old-recording-route.test.ts`. Step 7: `pnpm check:tooling` passes at 100% coverage.
- Cloud sandbox note: Playwright's own video ffmpeg build is missing here (it expects revision 1013, the image has 1011, which produced no video). The run used a temporary `PLAYWRIGHT_BROWSERS_PATH` whose `ffmpeg-1013/ffmpeg-linux` links to the system ffmpeg. This is an environment gap, not caused by this feature.
