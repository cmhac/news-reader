# Research: Newsletter reading room on phones

## R1. How the date and subject scroll with the newsletter

- **Decision**: In the phone layout, `prepareNewsletter` writes a small header (date, subject) at the top of the sandboxed document's body, styled from the same per-mode palette as the frame. Our own header outside the frame is not rendered on phones.
- **Rationale**: The newsletter scrolls inside its frame. On the web the frame is cross-origin (sandbox without `allow-same-origin`, spec 033), so the parent can neither read its height nor its scroll position; content inside the document is the only way that works in every shell. It needs no script in the frame.
- **Alternatives considered**: Auto-sizing the frame to its content so the page scrolls as one (needs `allow-same-origin`, impossible on the web, and long newsletters make a very tall frame); hiding the header on scroll events (same problem, and that is option B, not chosen).

## R2. Keeping one heading for assistive tech (FR-012)

- **Decision**: On phones the page keeps an `h1` with the subject, visually hidden (`nr-sr-only`), placed before the frame. The header written into the frame is `aria-hidden="true"` so the subject is not read twice. The wide layout keeps its visible `h2` (the page's `h1` there is "Feed").
- **Rationale**: Screen-reader users still land on a heading that names the newsletter; the frame's title ("Newsletter: <subject>") stays as today.
- **Alternatives considered**: A heading inside the frame only (a separate document's heading is not the page's heading).

## R3. Side margins

- **Decision**: `prepareNewsletter` takes `narrow: true` on phones, giving the frame body `padding: 4px 12px 20px` (today `4px 20px 20px`, kept in the wide layout). Spec 034's `color-scheme` line in the same style string is kept on merge.
- **Rationale**: The padding is ours, inside the frame; the sender's own margins stay untouched.

## R4. The images button and menu

- **Decision**: A new `ImagesButton` in `packages/ui/LetterFrame/` replaces `ImagePrompt`. A plain `<button>` with `aria-expanded` and `aria-controls` opens a non-modal panel (`role="group"`, labelled "Images") holding the state sentence and today's buttons (disclosure pattern). It closes after a choice, on Escape (focus back to the button), on a pointer press outside, on window `blur` (a tap into a cross-origin frame), and on a scroll of the frame's document where the app can see it (phone shells). The state icon is `image` or `image-off`; the hidden states (`prompting`, `notice`) add a dot in `--nr-color-ink` (spec 038 retires the accent token; the icon shape carries the meaning). The menu is drawn in the existing button and sheet styles, no new tokens.
- **Rationale**: A disclosure with real buttons is the simplest accessible pattern; `role="menu"` would require arrow-key menu semantics for only one or two actions. Window `blur` is the only signal the parent gets when the reader taps into a cross-origin frame on the web.
- **Alternatives considered**: The HTML `popover` attribute (light dismiss for free, but iOS 16 WebView support is missing and light dismiss does not see taps inside iframes); a bottom sheet (option C, not chosen).

## R5. Tapping a hidden-image box (FR-011)

- **Decision**: In the phone shells, the existing frame click listener (spec 033, catches links) also checks `closest('.nr-remote-image')` and opens the menu, moving focus to its first button. On the web the boxes stay plain.
- **Rationale**: Only the phone shells load the frame same-origin, so only there can the app see taps inside it.

## R6. Messages under the bar (FR-010)

- **Decision**: `LetterFrame` gets a `notices` slot rendered right under the bar, outside the scrolling area; `Letter` moves its error and link messages there. The "Link copied" status stays visually hidden.
- **Rationale**: Matches mockup board "Setting not saved"; the bar never moves.

## R7. Bar height and sender name

- **Decision**: Phone bar = `min-height: var(--nr-target)` items with `padding: calc(var(--nr-space-1) / 2) var(--nr-space-1)`, giving 48 px. Sender in `--nr-text-dek` 600, `white-space: nowrap; overflow: hidden; text-overflow: ellipsis; flex: 1; min-width: 0`. Back is icon-only with `aria-label="Back to feed"`. Until the entry loads, the name reads "Newsletter".
- **Rationale**: Existing tokens only; the ellipsis is the only thing that shrinks (FR-002).
