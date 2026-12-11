# Database contract: spec 043

Migration `supabase/migrations/20261211220000_hidden_items.sql`, test `supabase/tests/database/21_hidden_items.test.sql`.

1. `create table public.reader_hidden_items` as in data-model.md, RLS on, `revoke all ... from anon, authenticated`, `grant select, insert, delete ... to authenticated`, three owner policies.
2. `create or replace view public.feed_items` with the spec 038 columns unchanged and `item_hidden` appended:
   `(hi.item_id is not null) as item_hidden`, from `left join public.reader_hidden_items hi on hi.item_id = i.id and hi.owner_id = (select auth.uid())`.
3. `create or replace function public.feed_unread_counts()` (same signature as spec 038): the inner rows use `not f.is_read and not f.item_hidden` as unread.
4. `create or replace function public.mark_all_read(...)` (same signature): adds `and not f.item_hidden`.

Tests: another reader cannot see, insert or delete my rows; anon has no access; the view shows `item_hidden` only for my rows; hidden unread items drop out of the counts; mark all read skips hidden items and returns only the ids it marked; deleting the item or the user removes the row.

Client calls (PostgREST):
- Hide: `insert into reader_hidden_items (owner_id, item_id)` (upsert, ignore duplicates). Unhide: `delete ... where item_id = ?`.
- Feed pages and new-item counts add `item_hidden=eq.false` unless Show hidden items is on.
- Pinned: `feed_items?source_kind=eq.newsletter&is_read=eq.false&item_hidden=eq.false[&sender_id=eq.?]&order=feed_time.desc,id.desc&limit=200`.
