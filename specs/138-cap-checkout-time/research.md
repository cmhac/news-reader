# Research

## How to cap and try again

**Decision**: three `actions/checkout` steps per job, each `timeout-minutes: 2`; the first two `continue-on-error: true`; each later one `if: steps.<previous>.outcome == 'failure'`; between tries, stop leftover git processes and delete `.git`.

**Rationale**: a step that passes [`timeout-minutes`](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax#jobsjob_idstepstimeout-minutes) fails, and `continue-on-error` lets the next step react to its `outcome`. A skipped try has outcome `skipped`, so nothing runs after a success. The third try has no `continue-on-error`, so the job fails and later steps are skipped. An `if` without a status function also needs `success()`, so a cancelled run starts no new try. When `.git` is missing, checkout empties the workspace and starts again ([git-directory-helper.ts](https://raw.githubusercontent.com/actions/checkout/v7.0.1/src/git-directory-helper.ts)).

**Alternatives**: a composite action (cannot be used before checkout from the local repository, and its steps cannot have a time limit); a shell script instead of `actions/checkout` (would re-create its sign-in handling); YAML anchors (each try differs in name and condition); downloading less (Chris chose not to).

## Steps that run after a failure

Steps marked `always()` after a checkout only upload files, so a failed checkout leaves them nothing to act on.

## Not known

Why some runners are slow. A further try runs on the same machine and may be slow too.

## Proof on GitHub runners (Dec 27)

A temporary workflow, removed before review, pointed the first try at a proxy address that never answers.

- [Run 52177415314](https://github.com/cmhac/news-reader/actions/runs/52177415314), held once: try 1 was cut off at 2 minutes. Try 2, with no proxy set, was also cut off at 2 minutes, silently; try 3 succeeded in 6 seconds. Why try 2 waited is not known.
- Same run, held every time: all three were cut off, the job failed and the step after the checkout was skipped.
- [Run 52178511871](https://github.com/cmhac/news-reader/actions/runs/52178511871), four copies held once: all four succeeded on try 2 (8 to 11 seconds).
- A cut-off try leaves three git processes running (still there 119 seconds after they started); the clean-up step ends them.
