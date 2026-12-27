# Quickstart: check faster recordings

Needs only `pnpm install` and ffmpeg. In a cloud thread, set nothing by hand.

1. `time pnpm record:ui '/feed?rec=follow-topics'`: six clips in 20 s or less. Open `.recordings/index.html`: it says stepped.
2. `time pnpm record:ui --real-time '/feed?rec=follow-topics'`: 60 s or less, says real time, and movement shows.
3. `pnpm record:ui`: records nothing and explains how to name a flow.
4. Change a step of a saved flow to a button that doesn't exist and record it with a working flow: the working clips are kept, the broken ones are named with their step, the exit code is 1. No commit was needed. Undo the change.
5. All saved flows: `pnpm record:ui $(all flow names)`: none fails.
6. `pnpm gate recording-check` after a merge of main or a test-only commit: passes. After a change to a screen file: asks for a new recording.

## Results, Dec 27 (4-core cloud thread)

| Check | Result |
| --- | --- |
| 1. One flow, stepped | 6 clips in 14 s, app start not included (it was running) |
| 2. One flow, real time | 6 clips in 43 s, app start included, no setup, nothing left running |
| 3. No flow named | Explains itself, exit code 2 |
| 4. One broken flow, one working | 21 s, 6 working clips kept, 6 named with their step, exit code 1 |
| 5. All 49 saved flows | 290 of 294 clips in 306 s; the other two flows failed only in E-reader, were repaired, and then all 12 of their clips worked |
| 6. Merge, tests, documents | Covered by `tooling/tests/recording-screens.test.ts` with a real repository |

Not checked: a codespace and a Mac.
