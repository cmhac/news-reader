# Quickstart: Mark all read for newsletters only

1. `pnpm gate migration-tests` (needs Docker and the Supabase CLI): pgTAP checks the function marks newsletters only.
2. `pnpm --filter @news-reader/client test` and the Playwright UI suite: whole feed marks newsletters only, outlet feed has no button, newsletter view unchanged, Undo reverses.
3. By eye on the demo feed (`pnpm dev:web`, sign in as demo): with unread stories and newsletters, Mark all read says "Mark N newsletters as read?", stories stay bold.
