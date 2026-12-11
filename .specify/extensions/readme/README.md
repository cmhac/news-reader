# Spec README extension (project-owned)

This Spec Kit extension makes every spec folder carry a plain-English `README.md` for newcomers (spec 037, issue #67).

- `templates/readme-template.md`: the README guide, resolved as `readme-template` by `.specify/scripts/bash/resolve-template.sh`.
- `commands/speckit.readme.update.md`: the command, installed as the skill `/speckit-readme-update`.
- `extension.yml`: registers the command as a mandatory hook after `/speckit-specify`, `/speckit-clarify` and `/speckit-plan`.

The stock Spec Kit skills run mandatory after-hooks from `.specify/extensions.yml`, so this keeps working when Spec Kit regenerates its own skills on an upgrade. `pnpm gate spec-check` fails if the extension or its `after_specify` hook goes missing, and if a spec folder changed on a branch has no valid README.

This folder is the source of truth. To reinstall (for example after a Spec Kit upgrade dropped it, or after editing these files), install from a copy so the installer does not read and write the same folder:

```sh
rm -rf /tmp/speckit-readme && cp -r .specify/extensions/readme /tmp/speckit-readme
specify extension add --dev /tmp/speckit-readme --force
# A --dev install links the skill into a .specify-dev/ cache; keep a plain file like the git extension's skills.
f=.claude/skills/speckit-readme-update/SKILL.md
cp --remove-destination "$(readlink -f "$f")" "$f" && rm -rf .specify/extensions/readme/.specify-dev
```

Commit `.specify/extensions.yml`, `.specify/extensions/.registry`, this folder and `.claude/skills/speckit-readme-update/`. Never hand-edit the generated skill or the registry.
