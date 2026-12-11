# Research: Plain-English README in every spec folder

## R1. Where the README step lives so it survives Spec Kit upgrades

- **Decision**: A project-owned Spec Kit extension `readme` in `.specify/extensions/readme/`, installed with `specify extension add --dev`, providing the command `speckit.readme.update` and registering it as a mandatory (`optional: false`) hook on `after_specify`, `after_clarify` and `after_plan`.
- **Rationale**: Spec Kit 1.4.8's stock skills (`speckit-specify`, `speckit-clarify`, `speckit-plan`) already read `.specify/extensions.yml` and must execute mandatory after-hooks ("Mandatory Post-Execution Hooks"). Extensions are separate from the generated skills, so regenerating the stock skills on upgrade does not remove the step. Trial install in a scratch clone (Dec 11) confirmed: `specify extension add --dev <dir>` copies the extension into `.specify/extensions/readme/`, adds `readme` to `installed`, appends the three hook entries, writes `.specify/extensions/.registry`, and generates `.claude/skills/speckit-readme-update/SKILL.md`. `resolve-template.sh readme-template --json` then resolves the extension's template (resolver priority: overrides, presets, extensions, core).
- **Alternatives considered**:
  - Edit `.claude/skills/speckit-specify/SKILL.md`: overwritten when the integration is regenerated on upgrade. Rejected.
  - Template override only (`.specify/templates/overrides/`): a template alone does not make the agent write a second file. Rejected as the sole mechanism.
  - A preset that replaces the `specify` command: replaces the whole upstream command, so upstream fixes would be lost on upgrade. Rejected.
  - Lefthook/CI only, no hook: catches a missing README but doesn't write one. Kept as enforcement, not the mechanism.

## R2. One command or separate write/refresh commands

- **Decision**: One command, `speckit.readme.update`. It writes the README if missing, and otherwise compares it with the current spec (and plan, if present) and rewrites the parts that no longer match, leaving it alone when nothing changed.
- **Rationale**: Same guide and judgement in all three places; fewer skills to keep in sync.

## R3. Placing the README hook relative to the git auto-commit hook

- **Decision**: Keep the default order (git's optional commit hook is listed first, the readme hook after). The git hook is optional and only printed; the readme hook is mandatory and runs. Agents commit the README with the spec.
- **Rationale**: No change to the git extension's entries; the spec check catches a README missing from a commit anyway.

## R4. What the spec check enforces

- **Decision** (clarify Q1, Q2): For every `specs/NNN-slug/` folder that the branch changes (same changed-file source the branch-name rule uses), require `README.md` at the folder root, non-empty, with the six fixed headings from the guide, and no unfilled placeholders (`[ALL CAPS]` bracket tokens as in the Spec Kit templates, or `$ARGUMENTS`). Also require the `readme` extension in `installed` and its `after_specify` hook mandatory and enabled, mirroring the git extension rule.
- **Rationale**: Folders not changed are not re-checked, so unrelated pull requests are never blocked; the backfill covers everything on main.
- **Alternatives**: Check every folder on every run (Q1 B) rejected by clarify; word cap (Q2 C) rejected.

## R5. How the backfill is written

- **Decision**: Write each README by reading the folder's `spec.md` (header, input, clarifications), `plan.md` summary, and later folders that changed or replaced it (for example 029 replaced by 033, 010/012 removed by 018, 013/014 duplicated scheduler work), plus merged pull request titles where helpful. Status is one short phrase (for example "Shipped Dec 10, 2026", "Replaced by 033").
- **Rationale**: FR-007 requires accuracy to what shipped, not just what was planned.
- **Concurrency**: Specs 034 to 036 (and later) are being written in parallel. Before finishing, merge `main` in and backfill any new folder; their own branches will be asked to add one by the spec check when they next change their folder after this merges.

## R6. Audience and tone

- **Decision** (clarify Q3): A technically curious newcomer who doesn't know the project. Tool names (GitHub, Gmail, Bluesky) are fine; project jargon (FR numbers, "contract", "gate", "scope", Spec Kit terms) is avoided or explained in the same sentence. About 150 to 300 words.
