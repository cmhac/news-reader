# Google sign-in with Gmail access

## In short

Lets people sign in with Google, giving the app read-only access to their Gmail in the same step so it can find their newsletters, or sign in with an emailed link and connect Gmail later.

## What problem this solves

Newsletters are a core part of the feed, and they live in each reader's Gmail. The app needed a safe way to get long-lasting, read-only permission, store it securely, and let readers revoke it.

## What changes

Adds a basic sign-in page: Google sign-in with read-only Gmail permission, sign-in by emailed link, connect Gmail later, and disconnect (which deletes the stored permission). The permission is stored encrypted in the database. It also adds public home and privacy pages, which Google requires, a small Python package that lets background jobs use a reader's stored permission, and a checklist for the manual Google and Supabase setup.

## Where it fits

The Gmail newsletter job (016) uses this. The pages were restyled in 026, and sign-in inside the phone and desktop apps came in 028.

## Status

Shipped Dec 9, 2026; pages restyled by 026.

## Links

- [Full specification](spec.md)
- [Plan](plan.md)
- [Tasks](tasks.md)
- [Research notes](research.md)
- [How to check it works](quickstart.md)
- Related: [016-gmail-newsletter-ingest](../016-gmail-newsletter-ingest/)
- Related: [026-landing-page](../026-landing-page/)
- Related: [028-native-sign-in](../028-native-sign-in/)
