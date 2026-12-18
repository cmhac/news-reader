# Research

- **Decision**: In `Saved.tsx` `row()`, spread `item.model` and override `read: false` for the `FeedItem` only.
- **Rationale**: FeedItem draws "read" from `model.read` (also adds a screen-reader "Unread" word). The ⋯ menu and `setRead` use the untouched `item.model`/saved entry, so the true state stays visible and editable. The feed uses its own page, so it cannot change.
- **Alternatives**: a new FeedItem prop (more surface for a one-page need); CSS override on the Saved list (fights the card's own styles, risks e-ink and dark drift).
- **Screen readers**: cards will announce "Unread" on Saved. Accepted: it matches the look; the ⋯ menu still states the real state.
