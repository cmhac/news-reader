# Implementation Plan: Faster UI recordings, made once

**Branch**: `129-faster-recordings` | **Date**: 2026-12-27 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/129-faster-recordings/spec.md`

## Summary

Rework `pnpm record:ui` so it films only named flows, several clips at once. Stepped clips (the default) advance the page's clock and keep one picture per step, which ffmpeg turns into a video. `--real-time` keeps Playwright's video. A failed clip no longer ends the run. A recording stores a hash of the branch's own screen changes, so merges, tests and documents never make it out of date. CI's link check also accepts a "No screen change" comment. The written rule changes everywhere it is stated.

## Technical Context

**Language/Version**: TypeScript on Node 24 (runs on 22 too), through `tsx`

**Primary Dependencies**: Playwright 1.65.2 (already pinned), system ffmpeg (already required). Nothing new.

**Storage**: `.recordings/` (gitignored): `manifest.json`, `index.html`, MP4 clips

**Testing**: Vitest in `tooling/`, plus real recordings by hand (quickstart)

**Target Platform**: Cloud threads (4 cores), codespaces, Chris's Mac

**Project Type**: Command-line developer tool

**Performance Goals**: one flow in six clips: 20 s stepped, 60 s real time

**Constraints**: 48 MiB for a recording and 24 MiB for a clip; links on open pull requests keep passing

**Scale/Scope**: about 50 saved flows, six clips each

## Constitution Check

| Principle | Result |
| --- | --- |
| I, II | Spec approved by Chris on Dec 27 in the thread. He merges. |
| V | No contract change. |
| VI | Tests first; no floor lowered. Process code (browser, ffmpeg) stays in the existing ignored section and is checked by real runs. |
| VII | This feature amends it, with the wording Chris approved. No screen of the app changes. |
| X | CI still runs `recording-link` first. No check is removed. |

No violations. Checked again after the design: same result.

## Project Structure

### Documentation (this feature)

```text
specs/129-faster-recordings/
├── plan.md, research.md, data-model.md, quickstart.md, tasks.md
└── contracts/record-ui.md
```

### Source Code (repository root)

```text
tooling/src/
├── record-ui.ts           # command: named flows, parallel clips, keeps good clips, cleans up
├── recording-options.ts   # new: arguments, how many clips at once
├── recording-capture.ts   # new: stepped page, ffmpeg arguments, missing-ffmpeg repair
├── recording-screens.ts   # new: which files can alter a screen, and their hash
├── recording-scripts.ts   # step limit, step names in errors, repaired flows
├── recording-check.ts     # current = same screen hash, no failed clips
├── recording-link.ts      # also accepts "No screen change: reason"
└── recording-steps.ts     # the rule, as printed
tooling/tests/             # one test file for each of the above
tooling/claude-hooks/      # stop message and mapping text that still say Chris uploads clips
.specify/memory/constitution.md, CLAUDE.md, .claude/skills/visual-qa/SKILL.md, tooling/README.md
```

**Structure Decision**: small pure modules beside the existing recording files, so everything except driving the browser is unit tested.
