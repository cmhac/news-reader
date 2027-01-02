# Research: Compact layout for a phone held sideways

## R1. Telling a phone on its side

- **Decision**: short side of `screen` under 600, window wider than high, window at least 480 wide. Checked again on every `resize`.
- **Rationale**: the screen's short side doesn't change with the keyboard or with turning, so a tablet with its keyboard open stays a tablet. 600 is Android's usual line between phones and tablets. 480 keeps an upright phone with its keyboard open (wider than high, but at most about 450 wide) upright.
- **Alternatives**: a height media query (flips when a keyboard opens); `orientation: landscape` (same problem); the user agent (unreliable for tablets).

## R2. One class and one stylesheet

- **Decision**: `nr-app--side` on the app's frame, all rules in `shell/sideways.css`. `useWide()` is false sideways, so every screen draws its phone version.
- **Rationale**: React sees no change between upright and sideways, so nothing is rebuilt and state survives (FR-013). One file shows the whole layout.
- **Alternatives**: a third branch in each component (remounts, repeated code); rules spread over each component's file.
- Shared newsletter pages have no app frame and ask for the window's width alone, so they keep today's layout.

## R3. The newsletter's heading and column

- **Decision**: on phones the sender is always written in the heading inside the newsletter's frame, hidden unless the frame's root has `data-side`. The app sets that attribute from outside. The same attribute turns on the centered column: 640 px times the newsletter's text size.
- **Rationale**: changing the prepared HTML would reload the frame and lose the place. The frame is same-origin already (spec 097).
- A newsletter that is wider than the column needs is given the full width: after laying out, if the frame scrolls sideways the attribute becomes `full`, which drops the column.

## R4. Keeping the place in a newsletter

- **Decision**: remember the character at the top of the screen (`caretPositionFromPoint`, or `caretRangeFromPoint` where that is missing) after the reader scrolls or turns a page. When the frame's width changes, scroll or turn to that character. A move made this way doesn't replace what is remembered, so turning back is exact.
- **Rationale**: a share of the height drifts, because pictures and text grow differently with width. The browser's own scroll anchoring isn't in every browser.
- The read tracker is told the text was laid out again, so turning never counts as reading.

## R5. Keeping the place in the feed

- **Decision**: remember the rows at the top shortly after scrolling stops. When the list's width changes, put the first of them back at its height on screen, or a quarter of the way down if that is now off screen. Going back from a newsletter opened in the other position uses the same rule.

## R6. E-reader

- **Decision**: sideways, the feed's page bar holds the topic bar between Newer and Older, and the page number becomes screen reader only. A trend card's second and third articles show only when the list is tall enough, by a container query on the list's height.
- **Rationale**: the pager measures whole cards, so a card has to fit a page. CSS decides before it measures.
