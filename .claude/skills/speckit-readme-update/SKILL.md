---
name: speckit-readme-update
description: Write or refresh the spec folder's plain-English README.md
compatibility: Requires spec-kit project structure with .specify/ directory
metadata:
  author: news-reader
  source: readme:commands/speckit.readme.update.md
  version: 1.0.0
user-invocable: true
disable-model-invocation: false
---

# Write or refresh the spec README

Every spec folder (`specs/NNN-slug/`) has a `README.md` at its root: a short, plain-English description for someone who is new to the codebase and has no idea what is going on. Opening it should tell them, in about a minute, what the feature does, why, and where it fits in the app.

This command runs as a mandatory hook after `/speckit-specify` (write it), `/speckit-clarify` and `/speckit-plan` (refresh it). It can also be run by hand.

## User Input

```text
$ARGUMENTS
```

## Steps

1. Find the feature folder: read `.specify/feature.json` (`feature_directory`), or run `.specify/scripts/bash/check-prerequisites.sh --json --paths-only` from the repository root and use `FEATURE_DIR`. If neither works, stop and say so.
2. Load the README guide: run `.specify/scripts/bash/resolve-template.sh readme-template --json` and parse `TEMPLATE_CONTENT`. Follow its comment for audience, tone and length.
3. Read the folder's `spec.md` (title, input, clarifications, user stories, requirements, assumptions) and, if present, `plan.md` (summary) and `research.md`. If the feature changes or replaces earlier features, note their folder names.
4. If `README.md` does not exist at the folder root, write it from the guide:
   - Keep the six `##` headings exactly: `In short`, `What problem this solves`, `What changes`, `Where it fits`, `Status`, `Links`.
   - Replace every `[PLACEHOLDER]` and delete the guide comment.
   - Plain English for a technically curious newcomer: tool names are fine, project jargon is not (no requirement numbers, no Spec Kit words). Explain any unavoidable technical term in the same sentence.
   - About 150 to 300 words.
   - Status: a short phrase (for a new spec, "Draft, waiting for approval").
   - Links: relative links to `spec.md`, `plan.md` once it exists, and related spec folders (`../NNN-slug/`).
5. If `README.md` already exists, compare it with the current spec and plan. If what the feature does, why, where it fits, or its status no longer matches (for example a clarification answer narrowed the scope, or the plan added a part), rewrite only those parts. If everything still matches, leave the file unchanged and say so.
6. Never touch `design/README.md` (that file indexes mockups) or any file outside this spec folder.
7. Check the result: `pnpm gate spec-check` must pass for this folder.
8. Report: the README path and whether it was written, updated or left unchanged.