begin;
select plan(56);
-- Spec 149 (#274): the reading queue. Owner-only rows, each item once, new ones at the end; only news
-- and the reader's own newsletters; reading or hiding takes an item out; reorder_queue saves an
-- order; queuing never saves, hides, marks read or syncs; "Queue" is reserved as a collection name.
delete from public.items;
delete from public.sources;
delete from auth.users;

insert into auth.users (id, instance_id, aud, role, email) values
  ('00000000-0000-4000-8000-0000000000a1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'one@example.test'),
  ('00000000-0000-4000-8000-0000000000a2', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'two@example.test');
insert into public.sources (id, slug, name, homepage_url, domain, paywalled, active) values
  ('10000000-0000-4000-8000-000000000001', 'one', 'Outlet One', 'https://one.test', 'one.test', false, true);
insert into public.newsletter_senders (id, owner_id, address, display_name, detected_as, status) values
  ('50000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-0000000000a1', 'daily@l.test', 'Sample Daily', 'other', 'approved');
insert into public.items (id, platform, external_id, url, title, source_id, published_at) values
  ('30000000-0000-4000-8000-000000000001', 'news', 'n1', 'https://one.test/1', 'One', '10000000-0000-4000-8000-000000000001', now() - interval '1 hour'),
  ('30000000-0000-4000-8000-000000000002', 'news', 'n2', 'https://one.test/2', 'Two', '10000000-0000-4000-8000-000000000001', now() - interval '2 hours'),
  ('30000000-0000-4000-8000-000000000004', 'news', 'n4', 'https://one.test/4', 'Four', '10000000-0000-4000-8000-000000000001', now() - interval '4 hours');
insert into public.items (id, platform, external_id, url, title, owner_id, sender_id, published_at) values
  ('30000000-0000-4000-8000-000000000003', 'newsletter', 'd1', 'https://l.test/d1', 'Daily', '00000000-0000-4000-8000-0000000000a1', '50000000-0000-4000-8000-000000000001', now() - interval '3 hours');
insert into public.items (id, platform, external_id, url, title, author_did, author_handle, post_kind) values
  ('30000000-0000-4000-8000-000000000006', 'bluesky', 'at://x/6', 'https://bsky.app/6', 'A post', 'did:plc:one', 'one.test', 'original');

-- shape and grants
select has_table('public', 'reader_queue_items', 'the table exists');
select col_is_pk('public', 'reader_queue_items', array['owner_id', 'item_id'], 'each item is queued once');
select is((select relrowsecurity from pg_class where oid = 'public.reader_queue_items'::regclass), true, 'row-level security is on');
select has_index('public', 'reader_queue_items', 'reader_queue_items_order_idx', 'the order has an index');
select has_view('public', 'queue_entries', 'the view exists');
select has_function('public', 'reorder_queue', array['uuid[]'], 'the function exists');

set local role anon;
select throws_ok($$select count(*) from public.reader_queue_items$$, '42501', null, 'anon cannot read the queue');
select throws_ok($$select count(*) from public.queue_entries$$, '42501', null, 'anon cannot read its cards');
select throws_ok($$select public.reorder_queue('{}')$$, '42501', null, 'anon cannot reorder');

-- adding
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a1"}', true);
select lives_ok($$insert into public.reader_queue_items (owner_id, item_id) values ('00000000-0000-4000-8000-0000000000a1', '30000000-0000-4000-8000-000000000002')$$, 'news can be queued');
select lives_ok($$insert into public.reader_queue_items (owner_id, item_id) values ('00000000-0000-4000-8000-0000000000a1', '30000000-0000-4000-8000-000000000003')$$, 'so can the reader''s own newsletter');
select lives_ok($$insert into public.reader_queue_items (owner_id, item_id) values ('00000000-0000-4000-8000-0000000000a1', '30000000-0000-4000-8000-000000000001')$$, 'and another story');
select is(array(select item->>'title' from public.queue_entries order by queue_place, queued_at, id), array['Two', 'Daily', 'One']::text[], 'first added is first');
select is(array(select queue_place from public.queue_entries order by 1), array[1, 2, 3]::double precision[], 'each new item goes to the end');
select ok((select bool_and(queued_at is not null and source_kind is not null and not is_read and saved_at is null) from public.queue_entries), 'entries carry the card and when they were added, and nothing is saved');
select throws_ok($$insert into public.reader_queue_items (owner_id, item_id) values ('00000000-0000-4000-8000-0000000000a1', '30000000-0000-4000-8000-000000000001')$$, '23505', null, 'not twice');
select throws_ok($$insert into public.reader_queue_items (owner_id, item_id) values ('00000000-0000-4000-8000-0000000000a1', '30000000-0000-4000-8000-000000000006')$$, '42501', null, 'a Bluesky post cannot be queued');
select throws_ok($$insert into public.reader_queue_items (owner_id, item_id) values ('00000000-0000-4000-8000-0000000000a2', '30000000-0000-4000-8000-000000000004')$$, '42501', null, 'not for someone else');
select throws_ok($$update public.reader_queue_items set added_at = now()$$, '42501', null, 'only the place can be changed');

-- removing, and Undo to the same place
select lives_ok($$delete from public.reader_queue_items where item_id = '30000000-0000-4000-8000-000000000003'$$, 'an item can be removed');
select is(array(select item->>'title' from public.queue_entries order by queue_place, queued_at, id), array['Two', 'One']::text[], 'the rest stay in order');
select lives_ok($$insert into public.reader_queue_items (owner_id, item_id, place, added_at) values ('00000000-0000-4000-8000-0000000000a1', '30000000-0000-4000-8000-000000000003', 2, '2027-01-01T12:00:00Z')$$, 'Undo gives a place');
select is(array(select item->>'title' from public.queue_entries order by queue_place, queued_at, id), array['Two', 'Daily', 'One']::text[], 'it is back where it was');
select is((select queued_at from public.queue_entries where id = '30000000-0000-4000-8000-000000000003'), '2027-01-01T12:00:00Z'::timestamptz, 'with the time it was first added');

-- reordering
select lives_ok($$select public.reorder_queue(array['30000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000002', '30000000-0000-4000-8000-000000000003']::uuid[])$$, 'an order is saved');
select is(array(select item->>'title' from public.queue_entries order by queue_place, queued_at, id), array['One', 'Two', 'Daily']::text[], 'in the order given');
select lives_ok($$select public.reorder_queue(array['30000000-0000-4000-8000-000000000003', '30000000-0000-4000-8000-000000000003', '30000000-0000-4000-8000-000000000004']::uuid[])$$, 'repeats and items not queued are ignored');
select is(array(select item->>'title' from public.queue_entries order by queue_place, queued_at, id), array['Daily', 'One', 'Two']::text[], 'items not named keep their order after the named ones');
select lives_ok($$insert into public.reader_queue_items (owner_id, item_id) values ('00000000-0000-4000-8000-0000000000a1', '30000000-0000-4000-8000-000000000004')$$, 'an item added after a reorder');
select is(array(select item->>'title' from public.queue_entries order by queue_place, queued_at, id), array['Daily', 'One', 'Two', 'Four']::text[], 'goes to the end');

-- another reader
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a2"}', true);
select is((select count(*) from public.reader_queue_items), 0::bigint, 'another reader sees none of it');
select is((select count(*) from public.queue_entries), 0::bigint, 'or its cards');
select throws_ok($$insert into public.reader_queue_items (owner_id, item_id) values ('00000000-0000-4000-8000-0000000000a2', '30000000-0000-4000-8000-000000000003')$$, '42501', null, 'another reader''s newsletter cannot be queued');
select lives_ok($$insert into public.reader_queue_items (owner_id, item_id) values ('00000000-0000-4000-8000-0000000000a2', '30000000-0000-4000-8000-000000000001')$$, 'a story can be in two readers'' queues');
select is((select place from public.reader_queue_items), 1::double precision, 'each queue has its own places');
select lives_ok($$delete from public.reader_queue_items$$, 'a delete by another reader runs');
select lives_ok($$insert into public.reader_queue_items (owner_id, item_id) values ('00000000-0000-4000-8000-0000000000a2', '30000000-0000-4000-8000-000000000001')$$, 'queued again');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a1"}', true);
select is(array(select item->>'title' from public.queue_entries order by queue_place, queued_at, id), array['Daily', 'One', 'Two', 'Four']::text[], 'and removes none of mine');

-- reading and hiding
select lives_ok($$insert into public.reader_item_state (owner_id, item_id) values ('00000000-0000-4000-8000-0000000000a1', '30000000-0000-4000-8000-000000000001')$$, 'a story is read');
select is(array(select item->>'title' from public.queue_entries order by queue_place, queued_at, id), array['Daily', 'Two', 'Four']::text[], 'it leaves the queue');
select lives_ok($$insert into public.reader_queue_items (owner_id, item_id) values ('00000000-0000-4000-8000-0000000000a1', '30000000-0000-4000-8000-000000000001')$$, 'a read story can be queued again');
select is(array(select item->>'title' from public.queue_entries order by queue_place, queued_at, id), array['Daily', 'Two', 'Four', 'One']::text[], 'and stays');
select lives_ok($$insert into public.reader_item_state (owner_id, item_id) values ('00000000-0000-4000-8000-0000000000a1', '30000000-0000-4000-8000-000000000001') on conflict do nothing$$, 'marking it read again does nothing');
select is(array(select item->>'title' from public.queue_entries order by queue_place, queued_at, id), array['Daily', 'Two', 'Four', 'One']::text[], 'so it is still queued');
select lives_ok($$insert into public.reader_hidden_items (owner_id, item_id) values ('00000000-0000-4000-8000-0000000000a1', '30000000-0000-4000-8000-000000000002')$$, 'a story is hidden');
select is(array(select item->>'title' from public.queue_entries order by queue_place, queued_at, id), array['Daily', 'Four', 'One']::text[], 'it leaves too');
select is((select count(*) from public.reader_saved_items), 0::bigint, 'queuing saves nothing');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a2"}', true);
select is((select count(*) from public.reader_queue_items), 1::bigint, 'my reading leaves other queues alone');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a1"}', true);

-- the reserved name
select throws_ok($$insert into public.reader_collections (owner_id, name) values ('00000000-0000-4000-8000-0000000000a1', 'Queue')$$, '23514', null, '"Queue" is taken');
select throws_ok($$insert into public.reader_collections (owner_id, name) values ('00000000-0000-4000-8000-0000000000a1', 'qUEUE')$$, '23514', null, 'in any case');
select lives_ok($$insert into public.reader_collections (owner_id, name) values ('00000000-0000-4000-8000-0000000000a1', 'Queue two')$$, 'a longer name is fine');
select throws_ok($$update public.reader_collections set name = 'queue' where name = 'Queue two'$$, '23514', null, 'nor by renaming');
reset role;
alter table public.reader_collections disable trigger reader_collections_reserve_queue;
update public.reader_collections set name = 'Queue' where name = 'Queue two';
alter table public.reader_collections enable trigger reader_collections_reserve_queue;
set local role authenticated;
select lives_ok($$update public.reader_collections set name = 'QUEUE' where name = 'Queue'$$, 'a collection that had the name before keeps it');

-- the item or the reader goes
reset role;
select is((select count(*) from public.gmail_sync_changes where item_id = '30000000-0000-4000-8000-000000000003'), 0::bigint, 'queuing tells Gmail nothing');
delete from public.items where id = '30000000-0000-4000-8000-000000000004';
select is((select count(*) from public.reader_queue_items where item_id = '30000000-0000-4000-8000-000000000004'), 0::bigint, 'a deleted item leaves the queue');
delete from auth.users where id = '00000000-0000-4000-8000-0000000000a1';
select is((select count(*) from public.reader_queue_items where owner_id = '00000000-0000-4000-8000-0000000000a1'), 0::bigint, 'a deleted reader leaves no queue');

select * from finish();
rollback;
