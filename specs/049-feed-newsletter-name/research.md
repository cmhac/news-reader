# Research: spec 049

## R1. Where the label comes from

- Decision: change `labelFor()` in `packages/ui/src/components/FeedItem/FeedItem.tsx`, the only place that writes "Letter ·" (searched `apps`, `packages`, `tooling`).
- Rationale: the client model passes the plain sender name as `source`; the prefix is added only in the component.
- Alternatives: stripping it in the client model (rejected: the prefix is not there).

## R2. Screen reader cue

- Decision: render `<span class="nr-sr-only">Newsletter</span>` as the first thing inside the card button (before "Unread" and the time), only for `kind === 'newsletter'`. Use the existing `nr-sr-only` utility from `shared.css`.
- Rationale: matches the existing hidden "Unread" cue, keeps the visible line identical to an outlet's, and meets WCAG 1.4.1 (information not by color alone) for assistive tech. Clarify Q1 = A.
- Alternatives: `aria-label` on the button (rejected: replaces the whole accessible name and would duplicate the headline text); a `title` attribute (rejected: not reliably announced).

## R3. Bluesky and news

- Decision: leave `Bluesky · @handle` and the news reading-time suffix untouched (spec FR-003).
