# Research: CI checks

Decision, rationale, alternatives. Items marked **verify** are confirmed by a test or a trial run in the first tasks, not assumed.

## R1. Scoping in CI
- **Decision**: dorny/paths-filter v4 reading a committed filter file generated from `scopes.yaml`.
- **Rationale**: the plan names it; it handles pull request and push events and exposes per-scope outputs. The generator resolves `also:` and `all:` because the action only understands path globs.
- **Alternatives**: calling `pnpm gate scopes --base` in a first job (one fewer third-party action, same logic as hooks). Kept as the fallback if paths-filter v4 misbehaves; the verdict function is the same either way. **Verify**: both produce identical scopes on a fixture set (a test compares them).

## R2. Hook gates as CI jobs
- **Decision**: `ci-run` parses `lefthook.template.yml` and runs each job's command for a scope with `{staged_files}` replaced by the files changed against the base.
- **Rationale**: single source of the commands; satisfies FR-003 and the "same pinned versions" rule, since both use the repo's lockfiles.
- **Alternatives**: copy each command into the workflow (drift risk, rejected); run `lefthook run pre-commit --all-files` (cannot honour per-scope diffs and runs unrelated jobs).

## R3. Summary semantics
- **Decision**: pure function over `needs` results and the scope outputs. Skipped passes only when its scope output was false.
- **Rationale**: GitHub treats skipped as success, which would hide a job that never ran because of a broken condition (spec FR-009).

## R4. Main integrity
- **Decision**: workflow on `push` to `main`; checks `git merge-base --is-ancestor old new` and uses `GET /repos/{r}/commits/{sha}/pulls` per new commit. The bootstrap commit set lives in a protected JSON file.
- **Rationale**: the only detection possible on the Free plan; issue is the visible channel since a red run on `main` alone is easy to miss.
- **Edge**: a squash or merge-commit merge creates a new commit whose pulls entry exists; a rebase merge maps each rewritten commit too. **Verify** against PR #3's merge in this repo.

## R5. Merge audit signals
- **Decision**: from the closed event and REST reads: `merged_by`, merge method (commit parents), `auto_merge`, reviews, check run conclusion named "CI summary" at the head SHA, and time since the last push (head commit's committer date or the last `head_ref_force_pushed`/commit timeline event).
- **Rationale**: none of these identify an agent, so none is presented as proof (FR-021). They catch merges that bypassed a green check, used auto-merge, or happened with no time to review.
- **Alternatives**: `merged_by` equality check (always true under one identity, rejected); requiring an approving review (the author cannot approve their own PR, so it would never pass); a separate agent account (Chris decided to defer).

## R6. Floors and baseline guard
- **Decision**: compare `tooling/coverage-floors.json` to the base version key by key; fail on any decrease. For the Snug baseline require an approval line in the PR body written by Chris. **Caveat**: agents act as Chris's account and could write that line, so the guard makes the edit conspicuous (and CODEOWNERS-requested) rather than impossible; the audit comment repeats the baseline change.

## R7. Runners and cost
- **Decision**: Linux only; `ubuntu-latest`. Cache keys: pnpm store by `pnpm-lock.yaml`, uv by `uv.lock`, Turborepo by lockfile plus branch, Playwright browsers by installed version.
- **Rationale**: minutes on Linux cost a tenth of macOS; native jobs are phase 3.
- **Verify**: SC-002 timings on the first real runs.

## R8. Action pinning
- **Decision**: full commit SHA with the version in a trailing comment; `.github/**` is CODEOWNERS-protected and actionlint runs on it.
- **Note**: SHAs are looked up from each action's public release page at implementation time. This thread's GitHub access covers only this repository, so the plan records the versions, not hashes.

## R9. Pre-push scoping
- See the plan. **Verify** first with a failing test that reproduces "no upstream, specs-only change runs frontend jobs" through the generated `lefthook.yml`.

## R10. Permissions
- Default `permissions: contents: read` per workflow. `main-integrity.yml` adds `issues: write`; `merge-audit.yml` adds `pull-requests: write`, `issues: write`, `checks: read`. Triggers use `pull_request` (not `pull_request_target`) for CI so fork or branch code never runs with write tokens; the audit runs on `pull_request_target`-free `pull_request: closed` and reads only metadata, never checks out PR code.
