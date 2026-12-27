---
name: visual-qa
description: Use during every frontend change (apps/client, apps/desktop, packages/ui) to review changed screens in light, dark and e-ink modes, early and again after each fix, before writing the visual QA report.
---

# Visual QA

A layout bug that a person would see in a second is the kind an agent misses, because it cannot see the rendered page unless it looks. This skill makes it look. Cheap, certain checks come first and the judgment-based review second, so the review spends its attention on design quality instead of overflow a tool can measure.

Run it **early** (as soon as one screen renders), **after each fix**, and **once more before the pull request**. Do not wait to be asked and do not leave it to the end.

## When to use

- Any change under `apps/client`, `apps/desktop` or `packages/ui`, or to what a screen shows.
- After fixing a problem this skill found: run it again on the fix.
- Not for publisher pages inside the article webview (out of scope) or for native shell tests.

## Steps

1. **Start the app the way CI does.** `pnpm dev:web` serves the client on port 5173 and fails if the port is taken. Local work only; never review a deployed URL unless Chris asks. For states with no URL of their own, use `?mode=eink` (and `?mode=dark` once the client supports it; until then emulate `prefers-color-scheme: dark` in Playwright). Open sheets, error states and long content have no URL: cover them with a Playwright test.
2. **Write down the pass criteria first.** For each changed screen, list what must be true (hierarchy, spacing, nothing clipped or overlapping, every element on screen at 390 px wide, background present, tap targets reachable). A review without criteria finds what it expects.
3. **Read the accessibility snapshot before screenshots.** Use Playwright's accessibility snapshot of each changed screen to see structure and names. A snapshot cannot show layout, so it never replaces a screenshot.
4. **Run the deterministic layout check.** `pnpm gate snug`. It renders every key route at desktop (1280 wide) and phone (390 wide) widths, normal and e-ink, and reports overflow, overlap, clipping and stacking. Errors block. Warnings are printed and must be fixed or explained in the report. Fix every error before moving on.
5. **Run the accessibility check.** `pnpm --filter client e2e` runs the Playwright suites with axe. axe violations block like Snug errors. The pre-push hook no longer runs steps 4 and 5 (spec 065): CI is the first place they gate, so run them here, by hand, before you push.
6. **Screenshot every changed screen in every mode.** Light, dark and e-ink, at desktop and phone width, with Playwright (`PW_CHROMIUM_PATH=/opt/pw-browsers/chromium` in cloud threads). Wait for the page to settle before capturing. Record the exact URL, mode and viewport next to each screenshot. Capture console errors too. E-ink mode (`?mode=eink`) is shown to readers as **E-reader** (spec 087): the feed and an open newsletter turn pages instead of scrolling, so review page 1 and at least one later page (press Older/Next), and check that no item or line of text is cut off at the page edge.
7. **Check specifics with computed styles.** When a screenshot looks off, confirm with computed style (padding, display, overflow, position, color, visibility) instead of guessing, and compare with the approved mockups in the spec's `design/` folder if there are any.
8. **Critique each screenshot against the criteria.** Look for: broken spacing, missing background or styles, overlapping or clipped elements, content spilling off the phone screen, weak hierarchy, inconsistency with other screens, text that is hard to read in e-ink (black on white, no color-only meaning), a page that looks like a default template. Read every line of text too: if any of it is new or changed, it goes through the `ui-copy` skill. Write findings as a list: screen, mode, width, what is wrong, how bad.
9. **Fix, then add a regression test.** Fix the real cause. Every fixed layout bug gets a Playwright regression test in `apps/client/tests/ui/` that fails without the fix. Then go back to step 4 for the changed screens.
10. **Write the report.** When there are no open errors: `pnpm gate qa-report --write`, then open `specs/NNN-slug/visual-qa/report.json` for the current feature and fill in `findings` (what you reviewed, what you fixed, what stays open and why, what you could not verify). The report stores a hash of the changed frontend files, so any later edit makes it stale and you review again. Commit the report.
11. **Record the changed flows, once.** After the last change to what a screen shows, commit and run `pnpm record:ui '<flow>'` with only the flows you changed (saved in `tooling/src/recording-scripts.ts`; add one for a new feature). Stepped is the default; add `--real-time` only when the change directly modifies scrolling or animation. Publish `.recordings/` as one artifact with `publish_files` (every file except `manifest.json`). Comment the artifact link and commit on the pull request with `gh api repos/{owner}/{repo}/issues/{number}/comments -f body=...` (REST, never GraphQL). Run `pnpm record:link <artifact link>`. Give Chris the link and the commit. Record again only if a screen changes afterwards, never for a merge of main or a change to tests, documents or tooling. If frontend files changed but no screen did, comment `No screen change: <reason>` instead of recording. If publishing or commenting fails, say so, keep the pull request in draft and never mark it ready without a link.

## Output

- A list of findings per screen, mode and width.
- New Playwright regression tests for each fixed bug.
- A committed `specs/NNN-slug/visual-qa/report.json` that `pnpm gate qa-report --check` accepts.
- One recording of the changed flows from `pnpm record:ui`, and a note to Chris.
- A short "could not verify" list: what you could not check locally (native webview behavior, real device safe areas, states you could not reach).

## Never

- Never edit `tooling/snug/baseline.yaml`, and never accept your own failures. Changes to the baseline need Chris.
- Never make a check pass by hiding the problem: no `overflow: hidden`, no `display: none`, no deleting the element, no loosening an axe rule.
- Never write the report without reviewing the screens, and never reuse an old report after editing frontend files.
- Never fix code silently. Say what you found and what you changed, in the findings.
- Never lower a coverage floor, skip or weaken a test, or use `--no-verify`.
- If Snug or axe looks wrong (a false positive), stop and ask Chris. Do not work around it.
- Never mark a UI pull request ready without a recording artifact link (or a `No screen change:` line) in a pull request comment, and never use a call that needs GraphQL.
- Never film the whole app, and never record again when no screen changed.
