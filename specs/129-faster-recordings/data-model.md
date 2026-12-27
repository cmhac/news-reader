# Data model: Faster UI recordings

## Manifest (`.recordings/manifest.json`, local only)

| Field | Meaning |
| --- | --- |
| `commit` | The commit the clips show |
| `clips[]` | `file`, `route`, `width`, `mode` of each finished clip |
| `pace` | `stepped` or `real-time`; missing in older manifests |
| `screens` | Hash of the branch's own screen changes; missing in older manifests |
| `failed[]` | `clip` and `reason` (the step that failed); missing when all worked |
| `artifactLink` | Set by `pnpm record:link` |

A recording is current when it has clips, none failed, and `screens` equals the branch's hash now. Without `screens`, `commit` must contain the latest frontend commit, as before.

## Flow

A route that starts with `/`. If it names a script (`rec=`), the script must exist in `recording-scripts.ts`.

## No-screen-change statement

A line in a pull request comment: `No screen change: <reason>`, reason at least 10 characters.
