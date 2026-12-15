# Quickstart: check Gmail read on arrival

1. `pnpm gate migration-tests` (needs Docker and the Supabase CLI): the new database test checks that a stored newsletter queues add label and read, that no read mark is written in the app, that an unread action in the app replaces the queued read, and that readers without sync queue nothing.
2. `pnpm --filter @news-reader/client test -- SyncNotice` for the offer text.
3. Dev check after merge: with sync on, wait for the next Gmail run after a newsletter arrives; it shows read in Gmail (with the "News reader" label) and under "Unread newsletters" in the app.
