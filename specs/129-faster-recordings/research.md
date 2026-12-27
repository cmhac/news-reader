# Research: Faster UI recordings

Timings are from Dec 27 on a 4-core cloud thread, main `5e84d684`, one flow in six clips.

## How to film

- **Decision**: stepped by default, real time on request (Chris).
- **Rationale**: 13 s and 41 s, against 203 s today. Contact sheets showed the same screens.
- **Alternatives considered**: stills only (10 s, but no order or timing); fewer modes (hides dark and E-reader problems); a faster pace (hard to read).

## Stepped capture

- **Decision**: install Playwright's page clock before opening the page. After each step, run the clock forward by the step's pause, wait for requests to finish, finish running animations, wait for scrolling to stop, then take a JPEG held for the pause.
- **Rationale**: timers fire without waiting. `Animation.finish()` jumps finite animations to their end; endless ones refuse and are left alone.
- **Alternatives considered**: waiting for animations to end by themselves (slow, and never ends for spinners).

## Missing video tool in cloud threads

- **Decision**: real time only. If the ffmpeg build this Playwright wants is missing, make a temporary browsers folder that links to the installed browsers and to the system ffmpeg, and point Playwright at it for this run.
- **Rationale**: the image has build 1011, Playwright wants 1013. The same links worked by hand. Stepped clips never need it.
- **Alternatives considered**: downloading it (cloud network rules may refuse it); linking build 1011 (tested, writes no video).

## What makes a recording out of date

- **Decision**: a hash of the branch's own added and removed lines in screen files (`hashOwnChanges`, spec 065), stored in the manifest. Screen files are frontend files except tests, fixtures and Markdown.
- **Rationale**: the visual QA report already uses this hash and merges of main leave it unchanged. Manifests without a hash fall back to the old commit check.
- **Alternatives considered**: commit ancestry (asked again after test-only commits).

## Stating that no screen changed

- **Decision**: a pull request comment with a line starting `No screen change:` and a reason of at least 10 characters.
- **Rationale**: Chris sees it, and it needs no new file. Links keep passing because their check is unchanged.
