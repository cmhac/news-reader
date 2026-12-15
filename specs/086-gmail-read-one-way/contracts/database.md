# Database contract changes

- Migration `20261215140000_gmail_read_one_way.sql`: `drop function public.gmail_apply_read_states(uuid, text[], text[])`.
- Unchanged: `gmail_sync_changes`, triggers `items_gmail_sync` and `reader_item_state_gmail_sync` (including the `news_reader.gmail_origin` skip), `connect_gmail`.
- Database test `30_gmail_read_one_way.test.sql`: the function no longer exists; reading and unreading in the app still queue Gmail changes.
