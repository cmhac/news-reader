# Research: QA report check and spec READMEs

## Where the rule lives today

Decision: reuse the exact pattern `^specs/\d{3,}-[^/]+/README\.md$` from `checkBranchName` in `tooling/src/spec-check.ts`.
Rationale: it is the rule CLAUDE.md and the spec check already document; a deeper README such as `design/README.md` stays a normal change.
Alternatives: filtering any file named README.md (rejected: hides mockup README changes).

## Fallback when only READMEs changed

Decision: if filtering leaves no spec folder, use the unfiltered list.
Rationale: a pull request whose only spec change is its own README still resolves as before; two README-only folders stay ambiguous and fail with the existing message.
Alternatives: no fallback (rejected: would newly break a working case).

## Where the shared helper lives

Decision: new `tooling/src/spec-paths.ts`.
Rationale: neither gate should import the other; `qa-report.ts` is also loaded by the Claude Code hooks.
Alternatives: export from `spec-check.ts` (rejected: couples the QA gate to the spec gate's dependencies).

## Where the tests go

The issue names `tooling/tests/qa-report.test.ts`, but `featureDir` tests live in `tooling/tests/qa-report-main.test.ts`; the regression cases go there.
