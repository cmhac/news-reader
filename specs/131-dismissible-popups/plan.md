# Implementation Plan: Dismissible popups

**Branch**: `131-dismissible-popups` | **Date**: 2026-12-27 | **Spec**: [spec.md](spec.md)

## Summary

One client component, `PopupBar`, replaces `UndoBar`, the markup inside `SavedBar` and the three copies of the sender message bar. It adds a Close button, Escape, focus return and swipe.

## Technical Context

TypeScript, React 19 and Ionic in `apps/client`. No storage, contract or server change. Vitest and Testing Library for behaviour; Playwright (desktop and phone) for size, placement and swipe.

## Constitution Check

Passes. Tests first; UI change gets visual QA, a copy review ("Close") and a recording. No feed ordering or data change.

## Design

- `pages/PopupBar.tsx`: `text`, optional `action`, `onDismiss`, `error`. Owners keep their own timers, so timing is unchanged.
- Swipe: pointer events. Starts after 8px; releases past 48px sideways or 32px down dismiss; otherwise it returns. A swipe cancels the click on an action button. No drag when the theme is e-ink (E-reader sets it). No CSS transitions.
- Owners' dismiss: `useFeed.dismissHide`, `useSenders.dismissMessage`, and clearing local state elsewhere. None calls the server.
- CSS `.nr-popup`: stays below backdrops and menus, and sits above the page bar and bottom topic bar wherever it is rendered, including the Saved bar, which is outside the list column.

## Project Structure

`apps/client/src/pages/` (component and callers), `apps/client/src/app.css`, `apps/client/src/topics/topics.css`, `apps/client/tests/ui/popup-dismiss.spec.ts`.
