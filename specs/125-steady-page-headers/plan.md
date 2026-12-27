# Implementation Plan: Steady page headers

**Branch**: `125-steady-page-headers` | **Date**: 2026-12-27 | **Spec**: [spec.md](spec.md)

## Summary

A title row is as tall as its tallest item: 44 px with a button, 30 px without. Give every top-level
title row the minimum height of a button (`--nr-target`) and centre the title in it, with one rule in
`apps/client/src/app.css`. Spec 122 (merged during this work) already does this for feed headings, so
the new rule covers the Admin title bar and bare page titles. No component changes, so open branches get the fix when they merge main.
A Playwright test walks the navigation and compares title and tab bar positions.

## Technical Context

**Language/Version**: TypeScript, CSS

**Primary Dependencies**: React, Playwright

**Storage**: N/A

**Testing**: Playwright UI suite (`apps/client/tests/ui/`), run in CI's three shards

**Target Platform**: web, and the phone and desktop shells that show the same pages

**Project Type**: web app

**Constraints**: no `overflow: hidden`, no baseline or floor changes

**Scale/Scope**: one stylesheet rule, one test file

## Constitution Check

- I Spec-driven: spec 125. The approval before planning came from the coordinator (project memory:
  Chris's Dec 9 delegation for UI specs), not from Chris directly. Chris still merges.
- VI Tests: the Playwright test is written first and fails on today's code.
- VII UI changes: visual QA in light, dark and e-ink; recording linked on the pull request; no new
  text, so no copy review.

No violations.

## Project Structure

```text
apps/client/src/app.css                        # the shared title row rule
apps/client/tests/ui/steady-headers.spec.ts    # walks the navigation
specs/125-steady-page-headers/                 # spec, plan, research, quickstart, tasks, visual QA
```

No data model and no interfaces.
