# Quickstart

## The checks

1. Change a label in `apps/client/src/pages/Saved.tsx` to `The list could not be loaded.` and commit. The commit is blocked with the rules `standard`, `contraction` and `period`, and names the `ui-copy` skill.
2. Fix the wording and commit, then push without a review. The push is blocked.
3. Run `pnpm gate ui-copy --write`, fill in the decision and a note, run `--write` again, commit and push. It passes.
4. Change the label again. `pnpm gate ui-copy --review` says the review is out of date.
5. Change only code in the same file. The review is still valid.

## The wording

1. `pnpm dev:web`, then open each screen listed in [copy-decisions.md](copy-decisions.md) and compare.
2. In Review newsletters, reject an approved sender that has a saved newsletter. The dialog, button and notice leave the saved one out of the count.
3. In Settings, choose Disconnect Gmail. The dialog says saved newsletters are deleted.
4. Read the landing page, Setup step 1 and the Privacy page. Nothing says read-only, newest first or unranked.
