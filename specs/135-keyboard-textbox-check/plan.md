# Implementation Plan: Automated check for keyboard-covered text boxes

**Branch**: `135-keyboard-textbox-check` | **Date**: 2026-12-27 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/135-keyboard-textbox-check/spec.md`

## Summary

One Playwright spec opens every text box on the phone project with spec 132's two stand-in keyboards, and compares the text boxes in the source with its own list. It already runs in CI with the other browser suites. A pre-push job runs just this spec when the frontend changed.

## Technical Context

**Language/Version**: TypeScript (Node 22)

**Primary Dependencies**: Playwright (already in `apps/client`), Lefthook

**Storage**: N/A

**Testing**: the feature is a test; proved by removing the spec 132 fix and seeing it fail

**Target Platform**: developer machines, cloud threads, codespaces, GitHub Actions

**Project Type**: test and git hook

**Performance Goals**: under 90 seconds added to a frontend push (measured: 16 s together with spec 132's tests, 4 cores)

**Constraints**: no app code changes; no new dependency

**Scale/Scope**: 13 source files with text boxes, 14 screens

## Constitution Check

- Principle X says browser suites do not run in hooks. The pre-push job needs the amendment in the spec, which Chris must approve. Until he does, the hook, `CLAUDE.md` and the constitution stay unchanged. CI coverage needs no amendment.
- Principles I, VI and IX: Spec Kit used; no test skipped or weakened; no secrets.
- Principle VII: no screen changes, so the pull request carries a `No screen change:` comment.

## Research

- **Source scan for new boxes** rather than a shared component or lint rule: it needs no app change and sees boxes on screens no test visits. It counts `<input>` and `<textarea>` tags per file and refuses other ways of making a box. The one textarea that is never shown (entity decoding) is named as an exception.
- **Labels per screen** are compared too, so a box added by a shared helper on a listed screen fails.
- **CI**: the spec lives in `tests/ui/`, so the three Playwright shards run it already. No workflow change.
- **Pre-push**: `pnpm --filter client e2e keyboard-boxes --project=phone` behind `pnpm gate if-scope frontend`. Alternative (CI only) is Chris's other option on the card.

## Project Structure

```text
apps/client/tests/ui/keyboard-boxes.spec.ts   # the check and its list
apps/client/tests/support-text-boxes.ts       # finds text boxes in the source
apps/client/tests/support-keyboard.ts         # stand-in keyboard, shared with keyboard.spec.ts
tooling/lefthook.template.yml                 # pre-push job (after approval); lefthook.yml is generated
CLAUDE.md, .specify/memory/constitution.md    # after approval
```

No data model or interface contracts: nothing is stored or exposed.

## Validation

`pnpm --filter client e2e keyboard-boxes --project=phone` passes. Comment out `startKeyboardSpace();` in `apps/client/src/main.tsx` and it fails, naming the covered boxes (seen Dec 27: 6 failures).

## Complexity Tracking

No violations once the amendment is approved.
