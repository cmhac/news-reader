# Contract: workflow triggers and permissions

| Workflow | Triggers | Token permissions | Secrets |
| --- | --- | --- | --- |
| ci.yml | `pull_request` to main; `push` to main | `contents: read`; the scopes job also `pull-requests: read` (paths-filter lists PR files through the API) | none |
| main-integrity.yml | `push` to main | `contents: read`, `issues: write`, `pull-requests: read` | none |
| merge-audit.yml | `pull_request` types `closed` (job runs only if merged) | `contents: read`, `pull-requests: write`, `issues: write`, `checks: read` | none |

Rules: never `pull_request_target`; never check out or run PR code in a job that has write permission (the audit reads the base branch's tooling and PR metadata only); third-party actions pinned by full SHA; no `continue-on-error`; no retry actions.
