# Implementation Plan: Compact layout for a phone held sideways

**Branch**: `148-sideways-phone-layout` | **Date**: 2027-01-01 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/148-sideways-phone-layout/spec.md`

## Summary

Add a third layout to the web client beside "phone" and "computer". A small piece of code decides when a phone is on its side and puts one class on the app's frame. The screens keep drawing what they draw on an upright phone, and one stylesheet rearranges it: the tabs become a strip at the left, pictures move beside text, and an open newsletter's bar stands on its side. Because nothing is drawn again when the phone turns, menus and typed text survive. The reader's place in the feed and in a newsletter is kept by remembering the text or story at the top. See [research.md](research.md).

## Technical Context

- **Language**: TypeScript, React 19, Ionic (`apps/client`)
- **Storage**: none
- **Testing**: Vitest, Playwright with axe, Snug
- **Target platform**: browsers, the installed web app, the Android and iPhone apps
- **Performance**: turning redraws once, with no reload of the newsletter
- **Constraints**: no change on upright phones, tablets or computers; no new text; no contract, database or worker change

## Constitution Check

- I: spec and mockups approved by Chris on Jan 1. Pass.
- VI: tests first, floors unchanged, 100% of changed lines. Pass.
- VII: significant UI; mockups approved; visual QA in three modes and one recording. Pass.
- VIII: no change to what shows or its order. Pass.
- No violations, before or after design.

## Project Structure

### Documentation (this feature)

```text
specs/148-sideways-phone-layout/
├── spec.md  plan.md  research.md  quickstart.md  tasks.md  README.md
├── contracts/ui.md     # what shows where, by page
├── design/             # approved mockups
└── visual-qa/          # report
```

There is no data model: the feature stores nothing.

### Source Code

```text
apps/client/src/
├── shell/useWide.ts            # isSideways, useSideways; useWide is false sideways
├── shell/AppShell.tsx          # nr-app--side
├── shell/sideways.css          # the whole layout, in one file
├── feed/newsletterHtml.ts      # the sender in the heading, the text column
├── feed/letterAnchor.ts        # the text at the top of a newsletter, and back to it
├── pages/Letter.tsx            # uses both when the phone turns
├── pages/useKeepRow.ts         # the story at the top of the feed
├── pages/feedPlace.ts          # a place that no longer fits the screen moves onto it
├── pages/Feed.tsx, trends/TrendList.tsx
├── pages/SharedLetter.tsx      # keeps today's layout sideways
└── ereader/PageBar.tsx         # room for the topic bar
apps/client/tests/ui/sideways*.spec.ts, tests/support-sideways.ts
tooling/src/recording-scripts.ts, recording options  # a sideways flow
```

**Structure Decision**: all in `apps/client`. `packages/ui` components are unchanged; the app already restyles them by context.

## Complexity Tracking

None.
