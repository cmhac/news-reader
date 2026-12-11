# UI token contract: spec 038

Removed: `--nr-color-accent` (all modes). A guard test fails if any CSS or TSX file under `packages/ui/src` or `apps/client/src` names it.

Added (light, dark; e-ink all `#000000`):

| Token | Light | Dark | Allowed uses |
| --- | --- | --- | --- |
| `--nr-color-newsletter` | #E36440 | #F96E46 | Unread newsletter bar; Newsletters section marker |
| `--nr-color-newsletter-text` | #B34F32 | #F96E46 | Unread newsletter time; newsletter unread counts |
| `--nr-color-newsletter-tint` | 18% #F96E46 over ground | 18% #F96E46 over ground | Unread newsletter monogram ground |
| `--nr-color-news` | #2543B8 | #7F9BFF | Unread news bar; Outlets section marker |
| `--nr-color-news-text` | #2543B8 | #7F9BFF | Unread news time; outlet unread counts |
| `--nr-color-news-tint` | 18% cobalt over ground | 18% cobalt over ground | Outlet monogram ground (no picture) |
| `--nr-color-bluesky`, `-text`, `-tint` | sage shades (R1) | sage shades (R1) | Unread Bluesky post bar and time |
| `--nr-focus-width` | 0.1875rem | 0.1875rem | Focus ring width (e-ink 0.25rem) |

Tests: bars ≥ 3:1 and texts ≥ 4.5:1 on the mode's ground; ink on each tint ≥ 4.5:1; e-ink values are black.

Component contract `SourceLogo` (`@news-reader/ui`): props `name: string`, `kind: 'news' | 'newsletter' | 'bluesky'`, `src?: string | null`, `size: 'feed' | 'row' | 'list'`, `read?: boolean`. Renders an `<img alt="">` or a monogram `<span aria-hidden="true">`; never a broken image.
