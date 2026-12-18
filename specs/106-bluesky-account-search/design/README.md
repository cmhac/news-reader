# Mockups: search Bluesky accounts when adding outlets

Design canvas: https://claude.ai/artifact/3JH9U6of4KLcQ7B7rGpq5Q. PNG exports are in `png/`, named `<mode>-<width>-<state>.png`: light, dark and e-ink; desktop (1440 wide) and phone (390 wide).

## How they were made

These are screenshots of the current app, not drawings. A script loads the real sample admin from `main` at `6afa161` (`pnpm dev:web`, `/admin/outlets/new?demo=admin`), sets the display mode, adds the proposed search UI using the app's own classes (`nr-field`, `nr-input`, `nr-button`, `nr-label`, `nr-admin-flag`, `nr-admin-seen`, `nr-admin-headlines`) and takes the screenshot. The accounts, avatars, banners, counts, verifications and posts are real public Bluesky data fetched on Dec 18 2026 (one individual reporter's account was left out of the results list). Script and data: project files `design-106/shoot106.cjs` and `design-106/data.json`.

Current screens checked: Admin › Outlets › Add outlet (`AddOutlet.tsx`, spec 078) at phone and desktop width, light, dark and e-ink: back link, title, intro, the "Bluesky handle" box with its Look up button and hint, and after a lookup the account card, Recent activity, the outlet fields, the paywall choice and Add outlet / Cancel. The outlet list on the left and the tab bar are unchanged.

## States

1. `start`: the same box, relabelled "Find the outlet on Bluesky", with a Search button and a hint that it takes a name, a handle, @handle or a bsky.app link.
2. `results`: "Washington Post". Up to 25 accounts in Bluesky's order with avatar, name, handle, followers, Bluesky's check and who granted it ("Verified by Bluesky", "Verified by The Washington Post"), "Trusted verifier", and "Listed under …" for an account already in the app. Profile and Choose on each row; Show more at the end.
3. `profile`: The Athletic, whose Bluesky check is reported as no longer valid. Banner, avatar, name, handle, verification flags, followers, following, posts, join date, bio, Choose this account, Open on Bluesky, every verifier with its date and validity, and recent posts with link cards.
4. `picked`: Boston Globe chosen. Today's screen plus a Back to results link and the verification line on the account card.
5. `empty`: no matches, with a suggestion; the existing "Bluesky could not be reached" message is shown underneath only as an example of the other failure.

The blue check uses Bluesky's blue in light and dark and the ink colour in e-ink; the words always say what it means.

## Status

Approved by Chris, Dec 18 2026.
