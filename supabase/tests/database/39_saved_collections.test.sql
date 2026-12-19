begin;
select plan(52);
-- Spec 110 (#204): saved collections. reader_collections and reader_collection_items are
-- owner-only; names are trimmed, 1 to 40 characters, unique ignoring case and never "All"; only
-- saved items can be filed; unsaving takes an item out of every collection; deleting a collection
-- keeps its items saved; add_to_collection saves first; the views count and pick a cover.
-- Collections never touch read state, hiding or the Gmail sync queue.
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
  ('30000000-0000-4000-8000-000000000001', 'news', 'n1', 'https://one.test/1', 'Story one', '10000000-0000-4000-8000-000000000001', now() - interval '1 hour'),
  ('30000000-0000-4000-8000-000000000002', 'news', 'n2', 'https://one.test/2', 'Story two', '10000000-0000-4000-8000-000000000001', now() - interval '2 hours');
insert into public.items (id, platform, external_id, url, title, owner_id, sender_id, published_at) values
  ('30000000-0000-4000-8000-000000000003', 'newsletter', 'd1', 'https://l.test/d1', 'Daily one', '00000000-0000-4000-8000-0000000000a1', '50000000-0000-4000-8000-000000000001', now() - interval '3 hours');
insert into public.items (id, platform, external_id, url, title, author_did, author_handle, post_kind) values
  ('30000000-0000-4000-8000-000000000006', 'bluesky', 'at://x/6', 'https://bsky.app/6', 'A post', 'did:plc:one', 'one.test', 'original');
insert into public.reader_sources (owner_id, source_id) values
  ('00000000-0000-4000-8000-0000000000a1', '10000000-0000-4000-8000-000000000001');
insert into public.reader_saved_items (owner_id, item_id, created_at) values
  ('00000000-0000-4000-8000-0000000000a1', '30000000-0000-4000-8000-000000000003', now() - interval '30 minutes');

-- the tables, views and function
select has_table('public', 'reader_collections', 'reader_collections exists');
select has_table('public', 'reader_collection_items', 'reader_collection_items exists');
select col_is_pk('public', 'reader_collection_items', array['collection_id', 'item_id'], 'an item is in a collection once');
select is((select relrowsecurity from pg_class where oid = 'public.reader_collections'::regclass), true, 'row-level security is on for collections');
select is((select relrowsecurity from pg_class where oid = 'public.reader_collection_items'::regclass), true, 'row-level security is on for entries');
select has_view('public', 'collection_summaries', 'collection_summaries exists');
select has_view('public', 'collection_entries', 'collection_entries exists');
select has_function('public', 'add_to_collection', array['uuid', 'uuid'], 'add_to_collection exists');
select has_index('public', 'reader_collection_items', 'reader_collection_items_order_idx', 'collections page by their own index');

set local role anon;
select throws_ok($$select count(*) from public.reader_collections$$, '42501', null, 'anon cannot read collections');
select throws_ok($$select count(*) from public.collection_summaries$$, '42501', null, 'anon cannot read summaries');
select throws_ok($$select public.add_to_collection(gen_random_uuid(), gen_random_uuid())$$, '42501', null, 'anon cannot add');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a1"}', true);

-- names
select lives_ok($$insert into public.reader_collections (id, owner_id, name, last_added_at) values
  ('70000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-0000000000a1', 'Recipes', now() - interval '1 day')$$, 'a reader makes a collection');
select lives_ok($$insert into public.reader_collections (id, owner_id, name, last_added_at) values
  ('70000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-0000000000a1', 'Read later', now() - interval '2 days')$$, 'and another');
select throws_ok($$insert into public.reader_collections (owner_id, name) values
  ('00000000-0000-4000-8000-0000000000a1', 'recipes')$$, '23505', null, 'names are unique ignoring case');
select throws_ok($$insert into public.reader_collections (owner_id, name) values
  ('00000000-0000-4000-8000-0000000000a1', 'ALL')$$, '23514', null, '"All" is taken');
select throws_ok($$insert into public.reader_collections (owner_id, name) values
  ('00000000-0000-4000-8000-0000000000a1', '')$$, '23514', null, 'a name cannot be empty');
select throws_ok($$insert into public.reader_collections (owner_id, name) values
  ('00000000-0000-4000-8000-0000000000a1', ' Trips')$$, '23514', null, 'a name is stored trimmed');
select throws_ok($$insert into public.reader_collections (owner_id, name) values
  ('00000000-0000-4000-8000-0000000000a1', repeat('x', 41))$$, '23514', null, 'a name is at most 40 characters');
select lives_ok($$insert into public.reader_collections (owner_id, name) values
  ('00000000-0000-4000-8000-0000000000a1', repeat('x', 40))$$, '40 characters is fine');
select throws_ok($$insert into public.reader_collections (owner_id, name) values
  ('00000000-0000-4000-8000-0000000000a2', 'Theirs')$$, '42501', null, 'a reader cannot make a collection for someone else');
select lives_ok($$update public.reader_collections set name = 'Cooking' where id = '70000000-0000-4000-8000-000000000001'$$, 'a reader renames a collection');
select throws_ok($$update public.reader_collections set last_added_at = now()$$, '42501', null, 'only the name can be changed');
select throws_ok($$update public.reader_collections set name = 'cooking' where id = '70000000-0000-4000-8000-000000000002'$$, '23505', null, 'a rename cannot take a used name');

-- filing
select throws_ok($$insert into public.reader_collection_items (collection_id, owner_id, item_id) values
  ('70000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-0000000000a1', '30000000-0000-4000-8000-000000000001')$$, '23503', null, 'an unsaved item cannot be filed directly');
select lives_ok($$insert into public.reader_collection_items (collection_id, owner_id, item_id) values
  ('70000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-0000000000a1', '30000000-0000-4000-8000-000000000003')$$, 'a saved newsletter is filed');
select ok((select last_added_at > now() - interval '1 minute' from public.reader_collections where id = '70000000-0000-4000-8000-000000000001'), 'filing moves the collection to the top');
select lives_ok($$select public.add_to_collection('70000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001')$$, 'adding an unsaved news article saves and files it');
select ok(exists (select 1 from public.saved_items where id = '30000000-0000-4000-8000-000000000001'), 'it is in All');
select lives_ok($$select public.add_to_collection('70000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001')$$, 'adding twice does nothing');
select lives_ok($$select public.add_to_collection('70000000-0000-4000-8000-000000000002', '30000000-0000-4000-8000-000000000001')$$, 'an item can be in many collections');
select throws_ok($$select public.add_to_collection('70000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000006')$$, '42501', null, 'a Bluesky post cannot be added');

-- what the views say
select is(array(select name from public.collection_summaries order by last_added_at desc, id desc),
  array['Read later', 'Cooking', repeat('x', 40)], 'collections, most recently added-to first');
select is((select item_count from public.collection_summaries where id = '70000000-0000-4000-8000-000000000001'), 2::bigint, 'the count');
select is((select cover->>'id' from public.collection_summaries where id = '70000000-0000-4000-8000-000000000001'), '30000000-0000-4000-8000-000000000001', 'the cover is the newest entry');
select ok((select cover is null from public.collection_summaries where name = repeat('x', 40)), 'an empty collection has no cover');
select is(array(select id::text from public.collection_entries where collection_id = '70000000-0000-4000-8000-000000000001' order by added_at desc, id desc),
  array['30000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000003'], 'a collection lists its items, latest added first');
select ok((select added_at is not null and saved_at is not null and source_kind = 'outlet' from public.collection_entries where id = '30000000-0000-4000-8000-000000000001' limit 1), 'entries carry the card and when they were added');
select is((select count(*) from public.reader_item_state), 0::bigint, 'collections mark nothing read');
select is((select count(*) from public.reader_hidden_items), 0::bigint, 'collections hide nothing');
reset role;
select is((select count(*) from public.gmail_sync_changes), 0::bigint, 'collections queue no Gmail change');
set local role authenticated;

-- another reader
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a2"}', true);
select is((select count(*) from public.reader_collections), 0::bigint, 'another reader sees none of my collections');
select is((select count(*) from public.collection_entries), 0::bigint, 'or their items');
select throws_ok($$insert into public.reader_collection_items (collection_id, owner_id, item_id) values
  ('70000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-0000000000a2', '30000000-0000-4000-8000-000000000002')$$, '23503', null, 'another reader cannot file into my collection');
select lives_ok($$delete from public.reader_collections$$, 'a delete by another reader runs');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a1"}', true);
select is((select count(*) from public.reader_collections), 3::bigint, '...and deletes none of mine');

-- removing, unsaving, deleting
select lives_ok($$delete from public.reader_collection_items where collection_id = '70000000-0000-4000-8000-000000000002' and item_id = '30000000-0000-4000-8000-000000000001'$$, 'remove from one collection');
select ok(exists (select 1 from public.saved_items where id = '30000000-0000-4000-8000-000000000001'), 'it stays saved');
select lives_ok($$delete from public.reader_collections where id = '70000000-0000-4000-8000-000000000001'$$, 'delete a collection');
select is((select count(*) from public.saved_items), 2::bigint, 'its items stay in All');
select lives_ok($$select public.add_to_collection('70000000-0000-4000-8000-000000000002', '30000000-0000-4000-8000-000000000003')$$, 'file again');
delete from public.reader_saved_items where item_id = '30000000-0000-4000-8000-000000000003';
select is((select count(*) from public.reader_collection_items), 0::bigint, 'unsaving takes it out of every collection');

select * from finish();
rollback;
