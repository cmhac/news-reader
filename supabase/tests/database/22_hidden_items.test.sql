begin;
select plan(22);
-- Spec 043 (#54): a reader hides single items from their feed. reader_hidden_items is owner-only;
-- feed_items says item_hidden; hidden unread items leave the unread counts; mark_all_read skips them.
-- Hiding never touches reader_item_state (read state, which drives Gmail sync).
delete from public.items;
delete from public.sources;
delete from auth.users;

insert into auth.users (id, instance_id, aud, role, email) values
  ('00000000-0000-4000-8000-0000000000a1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'one@example.test'),
  ('00000000-0000-4000-8000-0000000000a2', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'two@example.test');
insert into public.sources (id, slug, name, homepage_url, domain, paywalled, active) values
  ('10000000-0000-4000-8000-000000000001', 'one', 'Outlet One', 'https://one.test', 'one.test', false, true);
insert into public.newsletter_senders (id, owner_id, address, display_name, detected_as, status) values
  ('50000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-0000000000a1', 'named@l.test', 'Named Letter', 'other', 'approved');
insert into public.items (id, platform, external_id, url, title, source_id, published_at) values
  ('30000000-0000-4000-8000-000000000001', 'news', 'n1', 'https://one.test/1', 'Kept', '10000000-0000-4000-8000-000000000001', now() - interval '1 hour'),
  ('30000000-0000-4000-8000-000000000002', 'news', 'n2', 'https://one.test/2', 'Hidden', '10000000-0000-4000-8000-000000000001', now() - interval '2 hours');
insert into public.items (id, platform, external_id, url, title, owner_id, sender_id, published_at) values
  ('30000000-0000-4000-8000-000000000003', 'newsletter', 'm1', 'https://l.test/1', 'Issue', '00000000-0000-4000-8000-0000000000a1', '50000000-0000-4000-8000-000000000001', now() - interval '3 hours');
-- Spec 062: the reader chose the outlet, so its news is in their feed.
insert into public.reader_sources (owner_id, source_id) values
  ('00000000-0000-4000-8000-0000000000a1', '10000000-0000-4000-8000-000000000001');

-- the table
select has_table('public', 'reader_hidden_items', 'reader_hidden_items exists');
select col_is_pk('public', 'reader_hidden_items', array['owner_id', 'item_id'], 'one row per reader and item');
select is((select relrowsecurity from pg_class where oid = 'public.reader_hidden_items'::regclass), true, 'row-level security is on');
select has_column('public', 'feed_items', 'item_hidden', 'feed_items.item_hidden exists');

set local role anon;
select throws_ok($$select count(*) from public.reader_hidden_items$$, '42501', null, 'anon cannot read hidden items');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a1"}', true);
select lives_ok($$insert into public.reader_hidden_items (owner_id, item_id) values
  ('00000000-0000-4000-8000-0000000000a1', '30000000-0000-4000-8000-000000000002'),
  ('00000000-0000-4000-8000-0000000000a1', '30000000-0000-4000-8000-000000000003')$$, 'a reader hides items');
select throws_ok($$insert into public.reader_hidden_items (owner_id, item_id) values
  ('00000000-0000-4000-8000-0000000000a2', '30000000-0000-4000-8000-000000000001')$$, '42501', null, 'a reader cannot hide for someone else');
select throws_ok($$update public.reader_hidden_items set created_at = now()$$, '42501', null, 'rows cannot be updated');

-- the view
select is((select item_hidden from public.feed_items where id = '30000000-0000-4000-8000-000000000002'), true, 'a hidden item says so');
select is((select item_hidden from public.feed_items where id = '30000000-0000-4000-8000-000000000001'), false, 'a shown item says so');
select is((select hidden from public.feed_items where id = '30000000-0000-4000-8000-000000000002'), false, 'hiding an item does not hide its outlet');
select is((select count(*) from public.reader_item_state), 0::bigint, 'hiding does not mark anything read');

-- counts
select is((select unread from public.feed_unread_counts() where source_id = '10000000-0000-4000-8000-000000000001'),
  1::bigint, 'a hidden unread item leaves the outlet''s unread count');
select is((select total from public.feed_unread_counts() where source_id = '10000000-0000-4000-8000-000000000001'),
  2::bigint, 'the total still counts it');
select is((select unread from public.feed_unread_counts() where sender_id = '50000000-0000-4000-8000-000000000001'),
  0::bigint, 'a hidden newsletter leaves its sender''s unread count');

-- mark all read
select is((select count(*)::int from public.mark_all_read(now())), 0, 'mark all read marks no stories and skips the hidden newsletter');
select is((select is_read from public.feed_items where id = '30000000-0000-4000-8000-000000000002'), false, 'the hidden item stays unread');

-- another reader
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a2"}', true);
select is((select count(*) from public.reader_hidden_items), 0::bigint, 'another reader sees none of my rows');
select is((select item_hidden from public.feed_items where id = '30000000-0000-4000-8000-000000000002'), false, 'my hide does not hide it for others');
select lives_ok($$delete from public.reader_hidden_items where item_id = '30000000-0000-4000-8000-000000000002'$$, 'a delete by another reader runs');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a1"}', true);
select is((select count(*) from public.reader_hidden_items), 2::bigint, '...and removes none of my rows');

-- cascades
reset role;
delete from public.items where id = '30000000-0000-4000-8000-000000000002';
select is((select count(*) from public.reader_hidden_items), 1::bigint, 'deleting an item removes its hidden rows');

select * from finish();
rollback;
