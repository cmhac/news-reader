# Data model: Recordings as artifacts

## Manifest (`.recordings/manifest.json`, gitignored)

| Field          | Type            | Rule                                                                                  |
| -------------- | --------------- | ------------------------------------------------------------------------------------- |
| `commit`       | string          | Full hash of `HEAD` when `record:ui` ran. Must be at or after the latest frontend commit. |
| `clips`        | array of Clip   | Non-empty for a valid recording.                                                      |
| `artifactLink` | string, optional | Set only by `pnpm record:link`. Must satisfy `isArtifactLink`. Cleared when `record:ui` runs again. |

## Clip

| Field   | Type   | Rule                                       |
| ------- | ------ | ------------------------------------------ |
| `file`  | string | MP4 file name inside `.recordings/`.        |
| `route` | string | The screen route, for the caption.          |
| `width` | number | Viewport width.                             |
| `mode`  | string | `default` or `eink`.                        |

The old `part` field is removed (no splitting). `record:ui` rewrites the manifest from scratch, so no migration is needed; a manifest that still has `part` is read and the field ignored.

## State

`absent` -> (`record:ui`) `recorded` (commit, clips) -> (`record:link`) `linked` (artifactLink). A new commit that touches frontend files makes `recorded` and `linked` stale, which `recording-check` reports. Running `record:ui` again resets to `recorded`.

## Bundle (`.recordings/`)

`index.html`, one MP4 per clip, `manifest.json`. `manifest.json` is not published. Total size of the published files is at most 48 MiB (research R1).

## Artifact link

A string matching `https://claude.ai/(public/)?artifact(s)?/<id>`. One shared definition in `tooling/src/recording-link.ts`.
