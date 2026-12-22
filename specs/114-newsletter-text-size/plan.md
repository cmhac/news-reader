# Implementation Plan: Newsletter text size per newsletter

**Branch**: `114-newsletter-text-size` | **Date**: 2026-12-22 | **Spec**: [spec.md](spec.md)

## Summary

Keep spec 097's steps and slider, but split its one value in two. The existing device value (`nr.textSize`, `--nr-text-scale`) sizes only the app's own text. A new per-newsletter value, keyed by sender, sizes the email inside the reading frame.

## Technical Context

**Language/Version**: TypeScript, React (Ionic client)
**Primary Dependencies**: existing `TextSizeSlider` (packages/ui), `prepareNewsletter`
**Storage**: `localStorage` on the device; no database or contract change
**Testing**: Vitest, Playwright (with axe), Snug
**Target Platform**: web, installed web app, native shells
**Project Type**: client app
**Performance Goals**: no change (the frame is already rebuilt on a size change)
**Constraints**: the frame still runs no scripts
**Scale/Scope**: one screen's behaviour plus one Settings sentence

## Constitution Check

- I Spec-driven: this feature folder. Chris asked for implementation now.
- V Shared contract: untouched.
- VI Tests: written first; 100% of changed lines.
- VII UI: visual QA in three modes and a recording. Minor UI change, so no mockups.
- VIII / IX: no content, ordering or secret changes.

Passes; no violations.

## Project Structure

```text
apps/client/src/settings/textSize.ts             per-newsletter read/write
apps/client/src/settings/useLetterTextSize.ts    new hook
apps/client/src/feed/newsletterHtml.ts           separate email scale and app scale
apps/client/src/pages/Letter.tsx                 use the newsletter's size
apps/client/src/pages/SharedLetter.tsx           email at normal size
apps/client/src/pages/settings/SettingsTextSize.tsx  wording
apps/client/tests/ui/                            browser tests
```

**Structure Decision**: client only, in the files spec 097 already touched.
