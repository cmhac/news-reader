# Implementation Plan: Cap a repository download at two minutes, with two more tries

**Branch**: `138-cap-checkout-time` | **Date**: 2026-12-27 | **Spec**: [spec.md](spec.md)

## Summary

In every job that checks out, the single checkout step becomes three capped tries with a clean-up step between them ([research.md](research.md)). A tooling test fixes that shape.

## Technical Context

**Language/Version**: GitHub Actions YAML; TypeScript (existing tooling package)

**Primary Dependencies**: `actions/checkout` v7.0.1 (already pinned)

**Testing**: Vitest, `tooling/tests/workflow-rules.test.ts`; a temporary proof workflow on the pull request

**Target Platform**: GitHub-hosted Ubuntu, macOS and Windows runners

**Constraints**: no change to what is fetched; workflow text never mentions retrying (existing rule)

**Scale/Scope**: 34 checkout steps in 10 workflow files

**Storage / Performance / Project type**: N/A; normal runs unchanged; build and test setup

## Constitution Check

- I (spec-driven): spec 138. Chris said yes to the shape on Dec 27. Pass.
- II (Chris merges): Pass.
- VI (tests first, nothing weakened): the existing "never continues past failures" rule is narrowed to exactly the first two checkout tries; the job still fails when the third fails, and the new test enforces that. Deliberate and part of what Chris approved. Pass.
- IX (secrets): none. Pass.
- X (failures fixed, never bypassed): no check's result is ignored; only the download is tried again. Pass.

No violations.

## Project Structure

```text
.github/workflows/*.yml                 # 34 checkout steps, three tries each
tooling/tests/workflow-rules.test.ts    # shape test; narrowed rule
specs/138-cap-checkout-time/
```

No data model or contracts.
