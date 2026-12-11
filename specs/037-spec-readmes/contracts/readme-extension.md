# Contract: readme extension

- Location: `.specify/extensions/readme/` (source of truth, committed).
- Manifest `extension.yml`: `id: readme`; provides command `speckit.readme.update` (file `commands/speckit.readme.update.md`); hooks `after_specify`, `after_clarify`, `after_plan` → `speckit.readme.update`, `optional: false`.
- Template: `templates/readme-template.md`, resolved as `readme-template`.
- Installed with `specify extension add --dev .specify/extensions/readme` (from a copy, or with `--force` to reinstall), which writes `.specify/extensions.yml`, `.specify/extensions/.registry` and `.claude/skills/speckit-readme-update/SKILL.md`. Never hand-edit those generated files.
- Spec check: fails if `readme` is not in `installed` or the `after_specify` hook `speckit.readme.update` is missing, disabled or optional.
- Command behaviour: resolve the feature folder (`.specify/feature.json` or `check-prerequisites.sh --json --paths-only`); resolve `readme-template`; if README.md is missing, write it from spec.md (and plan.md if present); otherwise compare and update only what no longer matches; keep under about 300 words; never touch `design/README.md`.
