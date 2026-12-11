# Implementation Plan: Stop Vercel preview deployments

**Branch**: `046-vercel-no-previews` | **Date**: 2026-12-11 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/046-vercel-no-previews/spec.md`

## Summary

Previews are already off through the `news-reader-dev` project setting (research R2), and Chris removed "Vercel" from `main`'s required checks (R4). This feature writes that down where it is enforced: a new settings record `deploy/vercel-dev.project.json`, a deploy-config gate rule that checks it, a pointer from the prod record, and updates to the constitution (hosting line, minor version), `CLAUDE.md` and `docs/setup/manual-setup.md` (required checks, no previews, no manual deploys, how to check and clear the temporary main-deploy stop). `apps/client/vercel.json` is not touched (R2).

## Technical Context

**Language/Version**: TypeScript (Node 22) for the gate; Markdown and JSON for the rest

**Primary Dependencies**: existing tooling package (`tooling/src/deploy/deploy-config.ts`), Vitest

**Storage**: N/A

**Testing**: Vitest unit tests in `tooling/tests/deploy/deploy-config.test.ts`; coverage floor and 100% changed-line coverage

**Target Platform**: CI (GitHub Actions) and Lefthook

**Project Type**: repository tooling and documentation

**Performance Goals**: N/A

**Constraints**: no secrets in CI (constitution IX), so the gate checks the committed record, not the live project; agents never edit branch protection (II)

**Scale/Scope**: about 6 files

## Constitution Check

- I Spec-driven: yes, spec 046, approved by the coordinator.
- II Chris decides merges, agents never edit branch protection: the required-check change was made by Chris; merge follows his permission.
- V Contract: not touched.
- VI Tests: gate rule tested first, 100% changed lines.
- VII UI: no screen change; `apps/client` untouched, so no recording is needed.
- IX Secrets: no secrets; the record holds only public settings.
- X Gates: the new rule runs in the existing deploy-config gate, same in hooks and CI.
- Technology Constraints, hosting line: amended (minor) to say dev deploys only from `main` and previews are not used.

Result: pass. Re-checked after design: pass.

## Project Structure

### Documentation (this feature)

```text
specs/046-vercel-no-previews/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── README.md
├── checklists/requirements.md
└── tasks.md
```

### Source Code (repository root)

```text
deploy/vercel-dev.project.json          # new settings record
deploy/vercel-prod.project.json         # note points to the dev record
tooling/src/deploy/deploy-config.ts     # checkVercel also checks the dev record
tooling/tests/deploy/deploy-config.test.ts
.specify/memory/constitution.md         # hosting line, 3.1.0 or next minor
CLAUDE.md                               # required checks, no previews, no manual deploys
docs/setup/manual-setup.md              # required checks and Vercel dev settings section
```

**Structure Decision**: extend the existing deploy-config gate rather than add a new gate, because it already owns the Vercel settings checks.

## Complexity Tracking

None.
