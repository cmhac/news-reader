# Contract: README guide

The spec check accepts a `specs/NNN-slug/README.md` only if:

1. It exists at the folder root (not `design/README.md`).
2. It has non-whitespace content.
3. It contains each of these headings exactly, on its own line:
   - `## In short`
   - `## What problem this solves`
   - `## What changes`
   - `## Where it fits`
   - `## Status`
   - `## Links`
4. It contains no unfilled placeholder: no token matching `\[[A-Z][A-Z0-9 _/-]*\]` (e.g. `[FEATURE NAME]`) and no `$ARGUMENTS`.

Failure message lists each folder and problem, then the standard four-part message (reproduce `pnpm gate spec-check`; fix: write the README from `.specify/extensions/readme/templates/readme-template.md` or run `/speckit-readme-update`; never delete the check).
