# Implementation Plan: QA report check ignores earlier specs' README edits

**Branch**: `067-qa-report-readme-edits` | **Date**: 2026-12-14 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/067-qa-report-readme-edits/spec.md`

## Summary

Add one small shared helper in `tooling/src/spec-paths.ts` that says whether a changed path is a spec folder's root `README.md`, and a function that drops those paths. `spec-check.ts` (`checkBranchName`) and `qa-report.ts` (`featureDir`) both use it. `featureDir` picks the feature folder from the changed files with those READMEs removed, and falls back to all changed spec folders if nothing is left, so a README-only change that names a single folder still resolves.

## Technical Context

**Language/Version**: TypeScript (tooling, run with tsx)

**Primary Dependencies**: none new

**Storage**: N/A

**Testing**: Vitest tooling tests (`pnpm check:tooling`), 100% changed-line coverage

**Target Platform**: developer machines and GitHub Actions

**Project Type**: monorepo tooling

**Performance Goals**: N/A

**Constraints**: behaviour of both gates unchanged for every other change set

**Scale/Scope**: three source files, two test files

## Constitution Check

- I Spec-driven: this spec, real Spec Kit run. Pass.
- V Contract: untouched. Pass.
- VI Tests: regression tests written first. Pass.
- VII UI: no UI, so no visual QA report or recording. Pass.
- X Gates: change keeps the one required check, `CI summary`. Pass.

No violations; no complexity to justify.

## Project Structure

### Documentation (this feature)

```text
specs/067-qa-report-readme-edits/
├── plan.md
├── research.md
├── quickstart.md
├── spec.md
└── tasks.md
```

### Source Code (repository root)

```text
tooling/
├── src/
│   ├── spec-paths.ts      # new: isSpecRootReadme, withoutSpecReadmes
│   ├── spec-check.ts      # checkBranchName uses the helper
│   └── qa-report.ts       # featureDir uses the helper, with fallback
└── tests/
    ├── spec-paths.test.ts          # new
    └── qa-report-main.test.ts      # regression cases for featureDir
```

**Structure Decision**: a new tiny module rather than exporting from either gate, so neither gate imports the other.
