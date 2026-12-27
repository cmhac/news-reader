# Command: `pnpm record:ui`

| Call | Result |
| --- | --- |
| `pnpm record:ui '/feed?rec=follow-topics'` | Six stepped clips |
| `pnpm record:ui '<flow>' '<flow>'` | Six clips for each |
| `pnpm record:ui --real-time '<flow>'` | Six clips in real time |
| `pnpm record:ui --all` | Every key screen (150 clips) |
| `pnpm record:ui` | Records nothing, explains the above |

Exit codes: 0 all clips made; 1 some clips failed, uncommitted screen changes, or too large; 2 wrong arguments or no ffmpeg.

With exit 1 after failures, the finished clips, `index.html` and `manifest.json` are kept, and each failed clip is printed with its step.
