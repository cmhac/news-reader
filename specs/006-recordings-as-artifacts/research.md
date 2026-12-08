# Research: Recordings as artifacts

All unknowns from the plan's Technical Context are resolved here. Evidence for the artifact route is spec 005 (`docs/experiments/phase0-results.md`, experiment 3): a page plus an MP4 published with `publish_files` plays in the viewer, files may be up to 32 MiB each and 64 MiB per publish, a new artifact is private to its owner, and a thread can post a PR comment through the REST API.

## R1. Size budget for one artifact

- **Decision**: The bundle (page plus clips) targets at most 48 MiB in total and at most 24 MiB per clip, against the tool limits of 64 MiB per publish and 32 MiB per file. `record:ui` encodes each clip at the current quality (CRF 32), and if the folder is over budget it re-encodes the largest clips at a higher CRF (step 4, up to CRF 44) and then at a lower frame rate (15 fps), and prints what it did. If it still does not fit it fails and names the clips that are too big.
- **Rationale**: The default plan (key routes x 2 modes x widths) produces many short clips of a few seconds each, so the budget is normally met at the first encode. A margin below the hard limits avoids a failed publish. Re-encoding is deterministic and testable with a size function injected into the budget logic.
- **Alternatives considered**: Splitting into numbered parts (the old 10 MB GitHub workaround) is exactly what spec FR-002 forbids and is removed. Publishing several artifacts is more links for Chris to open and breaks "one link". Trimming clip length alone loses what the clip shows.

## R2. How the bundle page works

- **Decision**: `record:ui` writes `.recordings/index.html`, a static page with no scripts from the network: one `<video controls muted loop playsinline>` per clip, grouped by route, with a caption of route, mode and width, and a heading naming the full commit hash and date. Clips are referenced by relative path.
- **Rationale**: Spec 005 showed a plain page with a relative MP4 plays in the viewer. No network scripts means the artifact page review has nothing to flag.
- **Alternatives considered**: One combined video (loses per-clip labels). A framework page (needless).

## R3. Where the artifact link is stored and how it is validated

- **Decision**: `.recordings/manifest.json` gains an optional `artifactLink`. A new command `pnpm record:link <url>` validates the link and writes it, and refuses a stale manifest or a non-artifact URL. Validation uses one exported function `isArtifactLink(text)` in `tooling/src/recording-link.ts`, built on the existing `ARTIFACT_LINK` pattern, and `findRecordingLink` uses the same pattern.
- **Rationale**: FR-005 wants one definition. Anchoring is the only difference between "contains a link" (comments) and "is a link" (command input), so both come from the same regular expression.
- **Alternatives considered**: A second copy of the pattern in the command (drift). Having the command call GitHub to find the link (adds network to a local step, and the thread already has the link from publishing).

## R4. What the pre-push check requires

- **Decision**: Per the clarification, `recording-check` requires a manifest with clips whose commit is at or after the latest frontend commit. It does not require `artifactLink`; CI `recording-link` and the rule that a thread never marks a PR ready without a link enforce it. Its failure text lists record, publish, comment, record the link, and no longer mentions `--attach`.
- **Rationale**: A comment needs an existing PR, so a first push cannot carry a link.
- **Alternatives considered**: Requiring the link at push time (cannot work for a first push); requiring it only on ready PRs (needs a GitHub call in pre-push, which the spec rules out).

## R5. How a thread publishes and comments

- **Decision**: Documented steps, not scripts: (1) `pnpm record:ui`; (2) publish `.recordings/` with the artifact `publish_files` tool, each file with `as` equal to its path inside the folder and `index.html` required; (3) post the link with `gh api repos/{owner}/{repo}/issues/{n}/comments -f body=...` (REST, no GraphQL), body naming the commit; (4) `pnpm record:link <url>`. A republish of the same artifact needs its slug and base version.
- **Rationale**: Publishing is a tool call a repository script cannot make (spec assumption). Printing these steps from `record:ui` keeps them in front of the thread.
- **Alternatives considered**: A script that posts the comment (needs a token in a local script; the thread already has `gh`).

## R6. Text that must change

- **Decision**: Constitution VII (version 1.1.0), `CLAUDE.md` (Recordings section and the Visual QA and pre-push lines), `.claude/skills/visual-qa/SKILL.md` (step 11 and the "Never try to post" line), `tooling/README.md`, the pre-push and `record:ui` messages, and the two tests that assert the old wording (`tooling/claude-hooks/tests/claude-md.test.ts`, `skills.test.ts`). The note in `docs/experiments/phase0-results.md` is history and stays. The phase 0 follow-up lines in `specs/002` and `003` are history and stay; only text that a thread reads as an instruction changes.
- **Rationale**: SC-004 is a repository search for the old route. A grep test (new) enforces it going forward.
- **Alternatives considered**: Editing historical specs (rewrites history; the spec says only contradicting merged text is updated, and these are results, not instructions).

## R7. Branch protection and amendments

- **Decision**: The constitution amendment goes in this same PR; Chris's merge is the amendment (Governance section).
