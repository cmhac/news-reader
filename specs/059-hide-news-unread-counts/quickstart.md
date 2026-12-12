# Quickstart: check newsletter-only unread counts

1. `pnpm dev:web`, open http://localhost:5173/feed?demo=reader (demo data has unread stories and newsletters).
2. Feed header: reads "N unread newsletters · updated …"; mark a story read: the number does not change; mark a newsletter read: it drops by one.
3. Sources ▾: outlets show no count; newsletters keep "N unread"; All sources shows "N unread newsletters".
4. Choose an outlet: header shows "Updated …" only. Choose a newsletter: "N unread · updated …".
5. Mark all read in the whole feed: "Mark everything as read?", "Mark all read", then "Marked read" with Undo.
6. Sources tab: outlet rows have no count, newsletter rows do.
7. Landing page signed out: the example caption has no count.
8. Automated: `pnpm --filter client test -- counts SourceFilter Sources Feed` and `pnpm --filter client exec playwright test tests/ui/unread-counts.spec.ts`.
