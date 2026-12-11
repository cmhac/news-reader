# Database contract: spec 038

Migration `supabase/migrations/20261211150000_feed_item_colors.sql`:

1. `alter table public.source_accounts add column avatar_url text check (avatar_url is null or (avatar_url ~ '^https://' and char_length(avatar_url) <= 2048));`
2. `create function public.source_logos() returns table (source_id uuid, avatar_url text) language sql stable security definer set search_path = ''` selecting, per active source, the oldest active account's non-null `avatar_url`. `revoke all … from public, anon, authenticated; grant execute … to authenticated;`
3. `create or replace view public.feed_items` as in `20261210150000_sources_settings.sql`, plus `l.avatar_url as source_avatar_url` from `left join public.source_logos() l on l.source_id = i.source_id` (the new column is appended last so `create or replace` is allowed).
4. `drop function public.feed_unread_counts(); create function … returns table (…, hidden boolean, avatar_url text)` with the same body plus the logo join; grants restored.

Database test `supabase/tests/database/18_feed_item_colors.test.sql` (pgTAP):

- the column exists, is nullable, and rejects `http://` and over-long values;
- `source_logos()` returns the oldest active account's picture, skips paused accounts, inactive sources and nulls;
- anon cannot execute it; authenticated can; authenticated still cannot select `source_accounts`;
- `feed_items.source_avatar_url` and `feed_unread_counts().avatar_url` carry the logo for outlet rows and null for newsletter rows.

Worker store (`services/news/bluesky/.../store.py`): `account_read(…, avatar: str | None | Unknown)` adds `avatar_url` to the PATCH body only when the run saw one of the account's own posts.
