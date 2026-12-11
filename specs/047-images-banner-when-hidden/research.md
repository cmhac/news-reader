# Research: Images banner when a sender's images are hidden

## R1. Where the banner decision lives

- **Decision**: `LetterFrame` decides. It already receives `images.state`; for `prompting` and `notice` it renders `ImagesBanner` under the bar (before other notices) and no `ImagesButton`; for `loaded` and `always` it renders `ImagesButton` as today; `hidden` renders neither.
- **Rationale**: One place for the rule, so every screen using `LetterFrame` (the client and the snapshot sample) behaves the same; `Letter.tsx` keeps passing one `images` prop.
- **Alternatives considered**: `Letter.tsx` passes the banner through `notices` (spreads the rule across callers); bring back the pre-039 `ImagePrompt` with all its states (the loaded/always lines are what issue #60 removed).

## R2. Reuse of the pre-039 banner

- **Decision**: New `ImagesBanner` modelled on the pre-039 `ImagePrompt` prompting branch (`git show 94bb679^1:packages/ui/src/components/LetterFrame/ImagePrompt.tsx`): `role="region"`, `aria-label="Remote images hidden"`, text, Load images, Always for this sender. Adds an image-off icon, ink 600 text and the compact phone variant.
- **Rationale**: Keeps the wording and region semantics Chris knew; accent-free per spec 038.
- **Alternatives considered**: Re-exporting the old component unchanged (no compact variant, old CSS used the accent focus outline).

## R3. Compact phone row

- **Decision**: `compact` prop (set by LetterFrame when `layout="stacked"`): text "Images hidden.", buttons "Load images" and "Always" (aria-label "Always load images from <sender>"), drawn 36 px with a transparent `::before` extension to 44 px (the pattern Mark unread uses), `flex-wrap: wrap` so a 320 px screen moves the button pair to a second row.
- **Rationale**: Fits one 56 px row at 390 px (measured in the mockup); WCAG 2.5.3 label-in-name holds because the visible word starts the accessible name.
- **Alternatives considered**: Full sentence on phones (two rows, about 100 px; rejected in clarify Q1).

## R4. Hidden-picture taps in the phone apps

- **Decision**: In `Letter.tsx` `catchLinks`, a click on `.nr-remote-image` focuses the banner's Load images button when the banner shows (`.nr-images-banner__load` inside the letter section) and otherwise opens the images menu as today.
- **Rationale**: The banner is already visible; opening a menu that no longer exists would do nothing. Focus (not auto-load) keeps the reader's approval explicit (constitution VIII).

## R5. Spec 041 overlap

- **Decision**: This feature does not touch `newsletterHtml.ts`. PR 76 (spec 041) touches `LetterFrame`/`newsletterHtml.ts`; when it merges, merge main into this branch and keep both sides.
