# Data model: Plain-English README in every spec folder

No database or contract changes. The "entities" are files.

## Spec README (`specs/NNN-slug/README.md`)

| Part | Rule |
| --- | --- |
| Title | `# <Plain name of the feature>` (first line) |
| `## In short` | One or two sentences: what this is. |
| `## What problem this solves` | Why it was needed, in everyday words. |
| `## What changes` | What changes for people using the app, or for the system behind it. |
| `## Where it fits` | Which part of the app; what it builds on and what later work changed or replaced it, with folder names. |
| `## Status` | One short phrase, e.g. "Shipped Dec 10, 2026" or "Replaced by 033 (system browser articles)". |
| `## Links` | The spec, plan, and related folders, as relative links. |

Validation (spec check): file present in every changed spec folder; non-empty; all six `##` headings present (exact text); no `[UPPER CASE]` placeholder tokens and no `$ARGUMENTS`.

Lifecycle: written after specify; refreshed after clarify and plan when scope changed; edited by hand when a later feature replaces it (only if that later feature touches the folder).

## README guide (`.specify/extensions/readme/templates/readme-template.md`)

The template above with placeholders and writing rules in an HTML comment. Resolved as `readme-template` by `.specify/scripts/bash/resolve-template.sh`.

## Readme extension registration (`.specify/extensions.yml`)

`installed` includes `readme`; `hooks.after_specify`, `hooks.after_clarify`, `hooks.after_plan` each contain `{extension: readme, command: speckit.readme.update, optional: false, enabled: true}`.
