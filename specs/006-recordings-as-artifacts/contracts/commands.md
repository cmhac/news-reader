# Command contracts: Recordings as artifacts

No network API changes. These are the command-line and message contracts the feature changes.

## `pnpm record:ui [routes...]`

- Refuses (exit 1) when frontend files are uncommitted. Refuses (exit 2) without ffmpeg, with the install hint.
- Writes `.recordings/index.html`, `*.mp4` and `manifest.json` (see data-model.md). Exit 0.
- Fits the folder into 48 MiB by re-encoding (research R1) and prints what it did. Exit 1 naming the clips if it cannot.
- Final output prints the four steps: publish `.recordings/` as one artifact (all files except `manifest.json`), comment the link with `gh api` (REST), run `pnpm record:link <url>`, tell Chris.

## `pnpm record:link <url>`

- Exit 0 and writes `artifactLink` when `<url>` is an artifact link and a manifest exists.
- Exit 1 with a failure message when the URL is not an artifact link, or there is no manifest.
- Makes no network call.

## `pnpm gate recording-check` (pre-push)

- Pass: no frontend change, or a manifest with clips whose `commit` is at or after the latest frontend commit. A missing `artifactLink` is not a failure.
- Fail (exit 1): no manifest or no clips; manifest older than the latest frontend commit. Message steps: record, publish, comment, record the link. Never mentions `--attach` or handing clips to Chris.

## `pnpm gate recording-link` (CI)

- Unchanged behaviour. Its failure message already describes the artifact route. It now uses the shared `isArtifactLink`/`ARTIFACT_LINK` definition (no change to what it accepts).

## Pull request comment

Posted with `gh api repos/{owner}/{repo}/issues/{number}/comments -f body=<text>`. The body holds the artifact link and the 8-character commit it covers.
