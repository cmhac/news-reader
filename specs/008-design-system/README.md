# Design system: how the app looks

## In short

Settles the app's visual style with Chris through mockups, then builds it as a shared library of colours, type, spacing and ready-made screen pieces.

## What problem this solves

Many agents would build screens in parallel. Without one agreed look, built once and reused, every screen would come out slightly different. The style also had to work in three modes: light, true-black dark, and e-ink for e-paper tablets.

## What changes

Chris picked a direction called "Kinds", where each type of item (news article, newsletter, Bluesky post) has its own look. It was built in `packages/ui` as style settings for the three modes and a set of components: feed item, source label, article frame, navigation, empty and error states, button and source row. Each has a test page checked in every mode at phone and desktop widths. The approved mockups are saved in `design/`.

## Where it fits

Every screen from 023 onward is drawn with these pieces. Later features added components, for example the sign-in pieces in 026.

## Status

Shipped Dec 9, 2026.

## Links

- [Full specification](spec.md)
- [Plan](plan.md)
- [Tasks](tasks.md)
- [Research notes](research.md)
- [How to check it works](quickstart.md)
- [Mockups](design/README.md)
- Related: [023-client-feed](../023-client-feed/)
- Related: [026-landing-page](../026-landing-page/)
