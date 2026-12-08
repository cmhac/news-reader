# Data model: CI checks

No database. These are the shapes the tooling functions pass around; each is a TypeScript type with a test.

- **ScopeVerdict**: `{ scope, changed: boolean, reason: 'paths' | 'also:<scope>' | 'all' }` per scope from `scopes.yaml`.
- **GateJob**: `{ name, scopes[], phase: 'pre-commit' | 'pre-push', command, reproduce, fix[] , doNot[] }` parsed from `lefthook.template.yml`.
- **JobResult** (summary input): `{ job, scopeChanged: boolean, result: 'success' | 'failure' | 'cancelled' | 'skipped' }`.
- **SummaryVerdict**: `{ ok: boolean, ran: string[], skipped: { job, reason }[], failed: { job, logUrl, reproduce }[] }`.
- **IntegrityFinding**: `{ kind: 'non-fast-forward' | 'no-merged-pr', oldTip, newTip, commits[], pusher }`; empty list means pass.
- **MergeAuditRecord**: `{ pr, mergedBy, mergedAt, method, headSha, summaryConclusion: 'success' | 'failure' | 'pending' | 'absent', autoMerge, approvedReview, secondsAfterLastPush, protectedFilesChanged[] }`.
- **Violation**: `'summary-not-green' | 'auto-merge' | 'merged-too-soon'` (floor and baseline changes are caught by ci-guards in CI; the audit only lists protected files the pull request changed). Any violation opens an issue.
- **Labels**: `merge-audit`, `main-integrity` (created by the workflow if missing, using only the issue-labels API).

State transitions: none; each record is written once. Issues are closed only by Chris.
