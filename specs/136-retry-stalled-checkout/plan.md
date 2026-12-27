# Implementation Plan: Retry a stalled repository download in GitHub checks

**Branch**: `136-retry-stalled-checkout` | **Date**: 2026-12-27 | **Spec**: [spec.md](spec.md)

## Summary

Add `GIT_HTTP_LOW_SPEED_LIMIT: 1000` and `GIT_HTTP_LOW_SPEED_TIME: 60` to the workflow-level `env` of every workflow with an `actions/checkout` step, and a test that keeps them there ([research.md](research.md)).

## Technical Context

**Language/Version**: GitHub Actions YAML; TypeScript (Node, existing tooling package)

**Primary Dependencies**: `actions/checkout` v7.0.1 (already pinned), `yaml` (already used by the test)

**Storage**: N/A

**Testing**: Vitest, `tooling/tests/workflow-rules.test.ts`

**Target Platform**: GitHub-hosted runners (Ubuntu, macOS, Windows)

**Project Type**: build and test setup

**Performance Goals**: a stalled fetch ends within about a minute

**Constraints**: no other workflow change; the existing workflow rule that workflow files never mention retrying stays, so comments say "tries again"

**Scale/Scope**: 10 workflow files

## Constitution Check

- I (spec-driven): spec 136, approved under Chris's delegation for the Dec 27 small fixes. Pass.
- II (Chris merges): no merge by an agent. Pass.
- VI (tests first): the workflow test is written and seen failing before the workflows change. Pass.
- VII (UI, interface text): no screen or text a reader sees. N/A.
- IX (secrets): none added. Pass.
- X (failures fixed, never bypassed): no check is skipped, rerun or weakened. Only the download is tried again, by the checkout step's existing behaviour. Pass.

No violations. Re-checked after design: unchanged.

## Project Structure

```text
.github/workflows/*.yml                 # the 10 that check out: workflow-level env
tooling/tests/workflow-rules.test.ts    # new test
specs/136-retry-stalled-checkout/       # spec, plan, research, quickstart, tasks
```

No data model or interface contracts: nothing is stored or exposed.

`native-android-release.yml` and `native-ios-scheduled.yml` check nothing out themselves; they call reusable workflows, which carry their own settings.
