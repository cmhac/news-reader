# Quickstart: check Gmail read state never changes the app

## Automated

- `uv run pytest services/gmail/newsletters` : regression tests show a history with `UNREAD` removed or added leaves the store untouched, and a message already read in Gmail is stored with no read mark.
- `supabase test db` : `30_gmail_read_one_way` shows the function is gone and app reads still queue Gmail changes.
- `pnpm --filter @news-reader/client test` : the offer text says nothing about keeping read state the same in both places.

## On dev after merge

1. Wait for a scheduled email triage run (7:19 AM or 5:19 PM ET) and the Gmail worker run after it.
2. Read-only query: newsletter rows in `reader_item_state` whose `read_at` falls inside a `worker_runs` row with `service = 'gmail'` since the deploy. Expected: zero.
3. Newsletters that arrived since the deploy are unread in the app until read there, and show under "Unread newsletters".
4. Read one in the app; within about 10 minutes it is read in Gmail and has the "News reader" label.
