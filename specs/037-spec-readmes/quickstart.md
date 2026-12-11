# Quickstart: validate spec READMEs

Prerequisites: `corepack enable && pnpm install`.

1. **Template resolves**: `.specify/scripts/bash/resolve-template.sh readme-template --json` prints the guide with the six headings.
2. **Hooks registered**: `grep -A3 'extension: readme' .specify/extensions.yml` shows `speckit.readme.update` under after_specify, after_clarify and after_plan with `optional: false`.
3. **Skill generated**: `.claude/skills/speckit-readme-update/SKILL.md` exists.
4. **Every folder has a README**: `for d in specs/*/; do [ -f "$d/README.md" ] || echo "missing $d"; done` prints nothing.
5. **Check passes**: `pnpm gate spec-check` exits 0.
6. **Check fails on a missing README**: on a scratch branch, `git rm specs/037-spec-readmes/README.md` and run `pnpm gate spec-check`; it fails naming `specs/037-spec-readmes`. Restore with `git checkout -- .` / `git reset --hard`.
7. **Self-test**: `pnpm gate selftest` includes "spec folder without README" and reports it rejected.
8. **Next new spec**: the next thread that runs `/speckit-specify` ends with a README in its folder (watch the next three, SC-003).
9. **Upgrade survival**: after a Spec Kit upgrade, `pnpm gate spec-check` still passes; if the extension was dropped, it fails and the extension README says how to reinstall.
