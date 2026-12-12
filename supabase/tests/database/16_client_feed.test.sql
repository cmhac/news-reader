begin;
select plan(27);
-- Spec 023: the feed shows every outlet's news, names each entry's source, and serves unread
-- counts, "Mark all read" and its Undo. The local seed holds fake rows; start empty.
delete from public.items;
delete from public.sources;
delete from auth.users;

insert into auth.users (id, instance_id, aud, role, email) values
  ('00000000-0000-4000-8000-0000000000a1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'a@example.test'),
  ('00000000-0000-4000-8000-0000000000b2', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'b@example.test');
insert into public.sources (id, slug, name, homepage_url, domain, paywalled, active) values
  ('10000000-0000-4000-8000-000000000001', 'one', 'Outlet One', 'https://one.test', 'one.test', false, true),
  ('10000000-0000-4000-8000-000000000002', 'two', 'Outlet Two', 'https://two.test', 'two.test', false, true),
  ('10000000-0000-4000-8000-000000000003', 'quiet', 'Quiet Outlet', 'https://q.test', 'q.test', false, true),
  ('10000000-0000-4000-8000-000000000004', 'gone', 'Retired Outlet', 'https://g.test', 'g.test', false, false);
insert into public.newsletter_senders (id, owner_id, address, display_name, detected_as, status) values
  ('50000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-0000000000a1', 'named@l.test', 'Named Letter', 'other', 'approved'),
  ('50000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-0000000000a1', 'plain@l.test', null, 'other', 'approved'),
  ('50000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-0000000000b2', 'theirs@l.test', 'Their Letter', 'other', 'approved');
insert into public.items (id, platform, external_id, url, title, source_id, published_at) values
  ('30000000-0000-4000-8000-000000000001', 'news', 'n1', 'https://one.test/1', 'One old', '10000000-0000-4000-8000-000000000001', now() - interval '5 hours'),
  ('30000000-0000-4000-8000-000000000002', 'news', 'n2', 'https://one.test/2', 'One new', '10000000-0000-4000-8000-000000000001', now() - interval '1 hour'),
  ('30000000-0000-4000-8000-000000000003', 'news', 'n3', 'https://two.test/1', 'Two', '10000000-0000-4000-8000-000000000002', now() - interval '3 hours');
insert into public.items (id, platform, external_id, url, title, owner_id, sender_id, published_at) values
  ('30000000-0000-4000-8000-000000000004', 'newsletter', 'm1', 'https://l.test/1', 'Named issue', '00000000-0000-4000-8000-0000000000a1', '50000000-0000-4000-8000-000000000001', now() - interval '2 hours'),
  ('30000000-0000-4000-8000-000000000005', 'newsletter', 'm2', 'https://l.test/2', 'Plain issue', '00000000-0000-4000-8000-0000000000a1', '50000000-0000-4000-8000-000000000002', now() - interval '4 hours'),
  ('30000000-0000-4000-8000-000000000006', 'newsletter', 'm3', 'https://l.test/3', 'Their issue', '00000000-0000-4000-8000-0000000000b2', '50000000-0000-4000-8000-000000000003', now() - interval '30 minutes');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a1"}', true);

-- view
select results_eq($$select item->>'title' from public.feed_items order by feed_time desc, id desc$$,
  $$values ('One new'), ('Named issue'), ('Two'), ('Plain issue'), ('One old')$$,
  'a reader with no follows sees every outlet''s news and only their own newsletters, newest first');
select results_eq($$select source_kind, source_name, source_id::text, sender_id::text from public.feed_items where id = '30000000-0000-4000-8000-000000000003'$$,
  $$values ('outlet'::text, 'Outlet Two'::text, '10000000-0000-4000-8000-000000000002'::text, null::text)$$,
  'a news entry names its outlet');
select results_eq($$select source_kind, source_name, sender_id::text from public.feed_items where id = '30000000-0000-4000-8000-000000000004'$$,
  $$values ('newsletter'::text, 'Named Letter'::text, '50000000-0000-4000-8000-000000000001'::text)$$,
  'a newsletter entry names its sender');
select is((select source_name from public.feed_items where id = '30000000-0000-4000-8000-000000000005'), 'plain@l.test',
  'a sender without a display name is named by its address');
select is((select count(*)::int from public.feed_items where source_id = '10000000-0000-4000-8000-000000000001'), 2,
  'the feed filters by outlet');

-- counts
select is((select sum(unread)::int from public.feed_unread_counts()), 5, 'everything starts unread');
select is((select unread::int from public.feed_unread_counts() where source_id = '10000000-0000-4000-8000-000000000001'), 2, 'unread per outlet');
select is((select unread::int from public.feed_unread_counts() where source_id = '10000000-0000-4000-8000-000000000003'), 0, 'an active outlet with no items is listed with 0');
select is((select count(*)::int from public.feed_unread_counts() where source_id = '10000000-0000-4000-8000-000000000004'), 0, 'a retired outlet with no items is not listed');
select is((select total::int from public.feed_unread_counts() where source_id = '10000000-0000-4000-8000-000000000001'), 2, 'total counts the outlet''s items');
select is((select total::int from public.feed_unread_counts() where source_id = '10000000-0000-4000-8000-000000000003'), 0, 'an outlet with no items has total 0');
select is((select count(*)::int from public.feed_unread_counts() where sender_id = '50000000-0000-4000-8000-000000000003'), 0, 'another reader''s sender is not listed');
select is((select source_kind from public.feed_unread_counts() where sender_id = '50000000-0000-4000-8000-000000000002'), 'newsletter', 'senders are listed as newsletters');

-- mark all read
select is(
  (select count(*)::int from public.mark_all_read(now() - interval '150 minutes', '10000000-0000-4000-8000-000000000001', null)),
  0, 'mark all read for an outlet marks nothing: stories are never marked (spec 064)');
select is((select is_read from public.feed_items where id = '30000000-0000-4000-8000-000000000001'), false, 'the outlet''s older story stays unread');
select is((select is_read from public.feed_items where id = '30000000-0000-4000-8000-000000000002'), false, 'the outlet''s newer story stays unread');
select results_eq(
  $$select m::text from public.mark_all_read(now(), null, null) as m order by 1$$,
  $$values ('30000000-0000-4000-8000-000000000004'), ('30000000-0000-4000-8000-000000000005')$$,
  'mark all read on the whole feed marks only the reader''s newsletters and returns exactly their ids');
select is((select sum(unread)::int from public.feed_unread_counts() where source_kind = 'outlet'), 3, 'every story is still unread after mark all read');
select throws_ok($$select * from public.mark_all_read(now(), '10000000-0000-4000-8000-000000000001', '50000000-0000-4000-8000-000000000001')$$,
  '22023', null, 'an outlet and a sender together are refused');

-- undo
select is(public.mark_items_unread(array['30000000-0000-4000-8000-000000000004', '30000000-0000-4000-8000-000000000005']::uuid[]), 2, 'undo makes the given newsletters unread');
select is((select count(*)::int from public.feed_items where not is_read), 5, 'the three stories and the two newsletters are unread');

select throws_ok($$select public.mark_items_unread(array(select gen_random_uuid() from generate_series(1, 5001)))$$,
  '22023', null, 'undo refuses more than 5000 ids');

-- other readers
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000b2"}', true);
select is(public.mark_items_unread(array['30000000-0000-4000-8000-000000000001']::uuid[]), 0, 'undo cannot touch another reader''s read state');
select is((select count(*)::int from public.feed_items where is_read), 0, 'read state is per reader');
reset role;
select is((select count(*)::int from public.reader_item_state where owner_id = '00000000-0000-4000-8000-0000000000a1'), 3, 'the first reader''s read rows are intact');

set local role anon;
select throws_ok($$select * from public.feed_unread_counts()$$, '42501', null, 'anon cannot read counts');
select throws_ok($$select * from public.mark_all_read(now(), null, null)$$, '42501', null, 'anon cannot mark all read');
reset role;

select * from finish();
rollback;
